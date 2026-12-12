"""SaneaMap — aplicação web (Flask + SQLite).

Rodar:  python app.py   →  http://localhost:5000
"""
import io, json, os, re, secrets, sqlite3, time
from datetime import datetime, timezone
from flask import Flask, g, jsonify, render_template, request

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE, "saneamap.db")
UPLOADS = os.path.join(BASE, "uploads")          # fora de /static: não é público
CATEGORIAS = {
    "esgoto": "Esgoto a céu aberto",
    "descarte": "Descarte irregular",
    "coleta": "Falta de coleta",
    "bueiro": "Bueiro entupido",
}
STATUS = {
    "aguardando": "Aguardando encaminhamento",
    "acompanhamento": "Em acompanhamento",
    "resolvido": "Resolvido",
}
# Área piloto: Ilha de Itamaracá (caixa com folga)
LAT_MIN, LAT_MAX, LNG_MIN, LNG_MAX = -7.82, -7.62, -34.95, -34.78
CODIGO_RE = re.compile(r"^SANE-\d{4}-\d{3,}$")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024   # 8 MB por requisição
os.makedirs(UPLOADS, exist_ok=True)


# ---------------------------------------------------------------- banco
SCHEMA = """
CREATE TABLE IF NOT EXISTS ocorrencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  categoria TEXT NOT NULL,
  descricao TEXT NOT NULL,
  referencia TEXT,
  lat REAL NOT NULL, lng REAL NOT NULL,
  endereco TEXT, bairro TEXT,
  status TEXT NOT NULL DEFAULT 'aguardando',
  criado_em TEXT NOT NULL,
  resolvido_em TEXT,
  foto_arquivo TEXT
);
CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ocorrencia_id INTEGER NOT NULL REFERENCES ocorrencias(id) ON DELETE CASCADE,
  data TEXT NOT NULL, descricao TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS solicitacoes_privacidade (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  protocolo TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL, codigo TEXT, descricao TEXT NOT NULL, contato TEXT,
  status TEXT NOT NULL DEFAULT 'recebida',
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_oc_status ON ocorrencias(status);
"""

def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db

@app.teardown_appcontext
def _close(_exc):
    d = g.pop("db", None)
    if d is not None:
        d.close()

def init_db():
    c = sqlite3.connect(DB_PATH)
    c.executescript(SCHEMA)
    c.commit(); c.close()

def agora():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def dias_em_aberto(row):
    ini = datetime.strptime(row["criado_em"], "%Y-%m-%dT%H:%M:%SZ")
    fim = datetime.strptime(row["resolvido_em"], "%Y-%m-%dT%H:%M:%SZ") if row["resolvido_em"] else datetime.utcnow()
    return max(0, (fim - ini).days)

# ---------------------------------------------------------------- limite de envios (memória)
_hits = {}
LIMITE_REGISTROS = int(os.environ.get("SANEAMAP_LIMITE", "20"))   # registros por IP por hora
def limitado(chave, maximo, janela=3600):
    """True se o IP já atingiu o limite. Só conta quando registrar_uso() é chamado."""
    lst = [t for t in _hits.get(chave, []) if time.time() - t < janela]
    _hits[chave] = lst
    return len(lst) >= maximo

def registrar_uso(chave):
    _hits.setdefault(chave, []).append(time.time())

def ip():
    return request.remote_addr or "?"

def erro(msg, code=400):
    return jsonify({"ok": False, "erro": msg}), code

# ---------------------------------------------------------------- páginas
def carregar_json(nome):
    with open(os.path.join(BASE, "data", nome), encoding="utf8") as f:
        return json.load(f)

@app.after_request
def _headers(r):
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return r

@app.route("/")
def inicio():
    return render_template("inicio.html")

@app.route("/guia")
def guia():
    canais = {k: v for k, v in carregar_json("canais.json").items() if not k.startswith("_")}
    return render_template("guia.html", canais=canais)

@app.route("/registrar")
def registrar():
    return render_template("registrar.html")

@app.route("/resultado")
def resultado():
    return render_template("resultado.html")

@app.route("/acompanhar")
def acompanhar():
    return render_template("acompanhar.html")

@app.route("/mapa")
def mapa():
    return render_template("mapa.html")

@app.route("/privacidade")
def privacidade():
    return render_template("privacidade.html")


# ---------------------------------------------------------------- API pública
def publico(row):
    """Somente dados públicos: sem foto, sem referência, coordenadas arredondadas (~100 m)."""
    return {
        "codigo": row["codigo"],
        "categoria": row["categoria"],
        "descricao": row["descricao"],
        "bairro": row["bairro"] or "Bairro não identificado",
        "endereco": row["endereco"],
        "lat": round(row["lat"], 3), "lng": round(row["lng"], 3),
        "status": row["status"], "status_texto": STATUS[row["status"]],
        "criado_em": row["criado_em"], "dias": dias_em_aberto(row),
    }

@app.get("/api/ocorrencias")
def api_lista():
    cat = request.args.get("categoria", "todos")
    sql, args = "SELECT * FROM ocorrencias", []
    if cat in CATEGORIAS:
        sql += " WHERE categoria = ?"; args.append(CATEGORIAS[cat])
    rows = db().execute(sql + " ORDER BY criado_em DESC, id DESC", args).fetchall()
    return jsonify([publico(r) for r in rows])

@app.get("/api/contagens")
def api_contagens():
    out = {"todos": 0}
    for k, label in CATEGORIAS.items():
        n = db().execute("SELECT COUNT(*) FROM ocorrencias WHERE categoria=?", (label,)).fetchone()[0]
        out[k] = n; out["todos"] += n
    return jsonify(out)

@app.get("/api/indicadores")
def api_indicadores():
    rows = db().execute("SELECT * FROM ocorrencias").fetchall()
    abertas = [r for r in rows if r["status"] != "resolvido"]
    pior = max(abertas, key=dias_em_aberto, default=None)
    bairros = sorted({(r["bairro"] or "") for r in rows if r["bairro"]})
    cfg = carregar_json("config.json").get("cobertura_esgoto", {})
    return jsonify({
        "pontos": len(rows),
        "bairros": bairros,
        "maior_tempo": None if pior is None else {
            "dias": dias_em_aberto(pior), "categoria": pior["categoria"],
            "bairro": pior["bairro"] or "bairro não identificado", "endereco": pior["endereco"]},
        "cobertura": {"valor": cfg.get("valor"), "fonte": cfg.get("fonte"), "descricao": cfg.get("descricao")},
    })

@app.get("/api/ranking")
def api_ranking():
    """Ranking de negligência por bairro.
    Critério (transparente): maior tempo em aberto entre os pontos NÃO resolvidos do bairro;
    desempate pela quantidade de pontos em aberto."""
    rows = db().execute("SELECT * FROM ocorrencias WHERE status != 'resolvido'").fetchall()
    agg = {}
    for r in rows:
        b = r["bairro"] or "Bairro não identificado"
        d = agg.setdefault(b, {"bairro": b, "max_dias": 0, "abertas": 0})
        d["max_dias"] = max(d["max_dias"], dias_em_aberto(r)); d["abertas"] += 1
    lst = sorted(agg.values(), key=lambda x: (-x["max_dias"], -x["abertas"], x["bairro"]))
    return jsonify(lst[:8])

@app.get("/api/protocolo/<codigo>")
def api_protocolo(codigo):
    codigo = codigo.strip().upper()
    if not CODIGO_RE.match(codigo):
        return erro("Código inválido. Use o formato SANE-AAAA-NNN (exemplo: SANE-2026-001).")
    r = db().execute("SELECT * FROM ocorrencias WHERE codigo=?", (codigo,)).fetchone()
    if not r:
        return erro("Nenhum registro encontrado para este código. Confira se digitou corretamente.", 404)
    ev = db().execute("SELECT data, descricao FROM eventos WHERE ocorrencia_id=? ORDER BY data DESC, id DESC", (r["id"],)).fetchall()
    d = publico(r)
    d["eventos"] = [{"data": e["data"], "descricao": e["descricao"]} for e in ev]
    d["ok"] = True
    return jsonify(d)


# ---------------------------------------------------------------- registro
def processar_foto(arquivo):
    """Valida (tipo real + tamanho), remove metadados (EXIF/GPS) e regrava como JPEG."""
    from PIL import Image
    dados = arquivo.read()
    if not dados or len(dados) > 6 * 1024 * 1024:
        raise ValueError("A foto deve ter até 6 MB.")
    try:
        img = Image.open(io.BytesIO(dados)); img.verify()
        img = Image.open(io.BytesIO(dados))
    except Exception:
        raise ValueError("Arquivo de imagem inválido.")
    if img.format not in ("JPEG", "PNG", "WEBP"):
        raise ValueError("Formato não permitido. Envie JPG, PNG ou WebP.")
    img = img.convert("RGB")
    img.thumbnail((1600, 1600))
    nome = secrets.token_hex(16) + ".jpg"
    img.save(os.path.join(UPLOADS, nome), "JPEG", quality=85)   # sem EXIF
    return nome

def proximo_codigo(conn, ano):
    n = conn.execute("SELECT COUNT(*) FROM ocorrencias WHERE codigo LIKE ?", (f"SANE-{ano}-%",)).fetchone()[0] + 1
    while conn.execute("SELECT 1 FROM ocorrencias WHERE codigo=?", (f"SANE-{ano}-{n:03d}",)).fetchone():
        n += 1
    return f"SANE-{ano}-{n:03d}"

@app.post("/api/ocorrencias")
def api_criar():
    f = request.form
    if f.get("website"):                        # armadilha anti-robô
        return erro("Não foi possível enviar.")
    try:
        if int(f.get("tempo_ms", "0")) < 3000:
            return erro("Envio rápido demais. Revise o formulário e tente novamente.")
    except ValueError:
        return erro("Requisição inválida.")
    if limitado("criar:" + ip(), LIMITE_REGISTROS):
        return erro("Limite de registros atingido. Tente novamente mais tarde.", 429)
    cat = f.get("categoria", "")
    if cat not in CATEGORIAS.values():
        return erro("Categoria inválida.")
    desc = (f.get("descricao") or "").strip()
    if not 10 <= len(desc) <= 280:
        return erro("A descrição deve ter entre 10 e 280 caracteres.")
    try:
        lat, lng = float(f.get("lat")), float(f.get("lng"))
    except (TypeError, ValueError):
        return erro("Marque a localização no mapa.")
    if not (LAT_MIN <= lat <= LAT_MAX and LNG_MIN <= lng <= LNG_MAX):
        return erro("A localização precisa estar na Ilha de Itamaracá (área piloto).")
    if f.get("aceite_lgpd") != "1":
        return erro("É necessário aceitar o termo de consentimento (LGPD).")
    arq = request.files.get("foto")
    foto = None
    if arq and arq.filename:
        try:
            foto = processar_foto(arq)
        except ValueError as e:
            return erro(str(e))
    ref = (f.get("referencia") or "").strip()[:120] or None
    end = (f.get("endereco") or "").strip()[:160] or None
    bai = (f.get("bairro") or "").strip()[:80] or None
    ts = agora()
    conn = db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        codigo = proximo_codigo(conn, ts[:4])
        cur = conn.execute(
            "INSERT INTO ocorrencias (codigo,categoria,descricao,referencia,lat,lng,endereco,bairro,status,criado_em,foto_arquivo)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (codigo, cat, desc, ref, lat, lng, end, bai, "aguardando", ts, foto))
        conn.execute("INSERT INTO eventos (ocorrencia_id,data,descricao) VALUES (?,?,?)",
                     (cur.lastrowid, ts, "Registro criado pelo morador e publicado no mapa do SaneaMap."))
        conn.commit()
    except Exception:
        conn.rollback()
        if foto and os.path.exists(os.path.join(UPLOADS, foto)):
            os.remove(os.path.join(UPLOADS, foto))
        return erro("Não foi possível salvar o registro agora.", 500)
    registrar_uso("criar:" + ip())
    return jsonify({"ok": True, "codigo": codigo, "criado_em": ts})


# ---------------------------------------------------------------- privacidade
@app.post("/api/privacidade")
def api_privacidade():
    f = request.get_json(silent=True) or {}
    if f.get("website"):
        return erro("Não foi possível enviar.")
    if limitado("priv:" + ip(), 10):
        return erro("Muitas solicitações em pouco tempo. Tente novamente mais tarde.", 429)
    tipo = f.get("tipo")
    if tipo not in ("exclusao", "correcao", "remover_foto"):
        return erro("Tipo de solicitação inválido.")
    desc = (f.get("descricao") or "").strip()
    if not 10 <= len(desc) <= 1000:
        return erro("Descreva a solicitação (entre 10 e 1000 caracteres).")
    codigo = (f.get("codigo") or "").strip().upper() or None
    if codigo:
        if not CODIGO_RE.match(codigo):
            return erro("Código inválido. Use o formato SANE-AAAA-NNN.")
        if not db().execute("SELECT 1 FROM ocorrencias WHERE codigo=?", (codigo,)).fetchone():
            return erro("Não encontramos esse código. Confira ou deixe o campo vazio.")
    contato = (f.get("contato") or "").strip()[:120] or None
    ts = agora()
    conn = db()
    n = conn.execute("SELECT COUNT(*) FROM solicitacoes_privacidade").fetchone()[0] + 1
    prot = f"PRIV-{ts[:4]}-{n:03d}"
    conn.execute("INSERT INTO solicitacoes_privacidade (protocolo,tipo,codigo,descricao,contato,criado_em) VALUES (?,?,?,?,?,?)",
                 (prot, tipo, codigo, desc, contato, ts))
    conn.commit()
    registrar_uso("priv:" + ip())
    return jsonify({"ok": True, "protocolo": prot})


init_db()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
