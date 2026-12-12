#!/usr/bin/env bash
[ -d venv ] || python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
echo "SaneaMap em http://localhost:5000  (Ctrl+C para parar)"
python app.py
