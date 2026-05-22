@echo off
title KVIZ Frontend (port 3000)
cd /d "%~dp0frontend"
echo Frontend se spousti na http://localhost:3000 ...
echo (nabihnuti muze trvat 30-60 sekund pri prvnim spusteni)
call yarn start
echo.
echo [Frontend skoncil. Stiskni klavesu pro zavreni.]
pause >nul
