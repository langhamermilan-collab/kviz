@echo off
title KVIZ Backend (port 8001)
cd /d "%~dp0backend"
call venv\Scripts\activate.bat
echo Backend se spousti na http://localhost:8001 ...
uvicorn server:app --host 0.0.0.0 --port 8001
echo.
echo [Backend skoncil. Stiskni klavesu pro zavreni.]
pause >nul
