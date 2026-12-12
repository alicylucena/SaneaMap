"""Ferramenta de linha de comando (sem painel admin no MVP).

  python manage.py listar                     → lista ocorrências
  python manage.py solicitacoes               → lista pedidos de privacidade (LGPD)
  python manage.py status SANE-2026-001 acompanhamento "Texto público do andamento"
  python manage.py status SANE-2026-001 resolvido "Problema solucionado"
  python manage.py atender PRIV-2026-001      → marca a solicitação como atendida
  python manage.py excluir SANE-2026-001      → apaga a ocorrência e a foto
"""
import os, sqlite3, sys
from app import DB_PATH, UPLOADS, STATUS, agora, init_db

init_db()
c = sqlite3.connect(DB_PATH); c.row_factory = sqlite3.Row
c.execute("PRAGMA foreign_keys = ON")
a = sys.argv[1:]
if not a: print(__doc__)
elif a[0] == "listar":
    for r in c.execute("SELECT codigo,status,categoria,bairro,criado_em FROM ocorrencias ORDER BY id"): print(tuple(r))
elif a[0] == "solicitacoes":
    for r in c.execute("SELECT * FROM solicitacoes_privacidade ORDER BY id"): print(dict(r))
elif a[0] == "status" and len(a) >= 3:
    cod, st, txt = a[1].upper(), a[2], (a[3] if len(a) > 3 else None)
    if st not in STATUS: sys.exit("status válido: " + ", ".join(STATUS))
    r = c.execute("SELECT id FROM ocorrencias WHERE codigo=?", (cod,)).fetchone() or sys.exit("código não encontrado")
    ts = agora()
    c.execute("UPDATE ocorrencias SET status=?, resolvido_em=? WHERE id=?", (st, ts if st == "resolvido" else None, r["id"]))
    c.execute("INSERT INTO eventos (ocorrencia_id,data,descricao) VALUES (?,?,?)", (r["id"], ts, txt or STATUS[st]))
    c.commit(); print("ok")
elif a[0] == "atender" and len(a) == 2:
    c.execute("UPDATE solicitacoes_privacidade SET status='atendida' WHERE protocolo=?", (a[1].upper(),)); c.commit(); print("ok")
elif a[0] == "excluir" and len(a) == 2:
    r = c.execute("SELECT id,foto_arquivo FROM ocorrencias WHERE codigo=?", (a[1].upper(),)).fetchone() or sys.exit("código não encontrado")
    if r["foto_arquivo"]:
        p = os.path.join(UPLOADS, r["foto_arquivo"])
        if os.path.exists(p): os.remove(p)
    c.execute("DELETE FROM ocorrencias WHERE id=?", (r["id"],)); c.commit(); print("excluída")
else: print(__doc__)
