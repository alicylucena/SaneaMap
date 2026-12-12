# SaneaMap — MVP

Plataforma cidadã para registrar e acompanhar problemas de saneamento na Ilha de Itamaracá (PE).
Flask + SQLite + Leaflet/OpenStreetMap. O visual vem do HTML exportado do Stitch (pasta `reference/`).

## Como rodar (precisa de Python 3.10+ e internet)

**Windows:** dê dois cliques em `iniciar.bat` (ou rode no terminal).
**Mac/Linux:** `./iniciar.sh`

Manual:
```
python -m venv venv
venv\Scripts\activate        # Windows   |   source venv/bin/activate   # Mac/Linux
pip install -r requirements.txt
python app.py
```
Abra http://localhost:5000. O banco (`saneamap.db`) e a pasta `uploads/` são criados sozinhos.
Use `localhost` (não o IP da rede): o navegador só libera GPS/câmera em localhost ou HTTPS.

## Como funciona
- **Publicar no mapa marcado:** grava no banco, gera `SANE-AAAA-NNN` e o ponto aparece no mapa na hora (sem moderação no MVP).
- **Desmarcado:** nada é enviado ao servidor. Texto e PDF são gerados no próprio navegador e somem ao sair da página.
- Fotos ficam em `uploads/` (não públicas), sem metadados EXIF/GPS. O mapa público não mostra foto nem "ponto de referência",
  e as coordenadas públicas são arredondadas (~100 m).
- O PDF é gerado no navegador (jsPDF), a partir dos dados do próprio registro.

## Gestão sem painel admin (linha de comando)
```
python manage.py listar
python manage.py status SANE-2026-001 acompanhamento "Encaminhado à Compesa"
python manage.py status SANE-2026-001 resolvido "Problema solucionado"
python manage.py solicitacoes            # pedidos de privacidade (LGPD)
python manage.py atender PRIV-2026-001
python manage.py excluir SANE-2026-001   # apaga registro e foto
```
Os status mudam a linha do tempo pública e o contador de dias.

## Dados que você precisa conferir
- `data/canais.json`: textos e telefones do Guia de Canais (vieram do protótipo).
- `data/config.json`: cobertura de esgoto exibida na Início (valor e fonte vieram do protótipo; use `null` para "dado não disponível").
- Limite de registros por IP: 20/hora (variável `SANEAMAP_LIMITE`).

## Serviços externos usados (sem chave)
Tailwind, Google Fonts/Material Symbols, Leaflet, leaflet.heat e jsPDF via CDN; mapa OpenStreetMap; busca de endereço pelo Nominatim (OSM).
O ditado por voz usa o reconhecimento do navegador (Chrome/Edge).
