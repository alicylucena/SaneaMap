@echo off
if not exist venv (python -m venv venv)
call venv\Scripts\activate
pip install -r requirements.txt
echo.
echo SaneaMap em http://localhost:5000  (Ctrl+C para parar)
python app.py
