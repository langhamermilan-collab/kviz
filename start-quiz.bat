@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title KVIZ.LAN - Launcher

echo ============================================================
echo   KVIZ.LAN - Spousti se backend + frontend
echo ============================================================
echo.

REM --- Kontrola, zda byl spusten setup ---
if not exist "%~dp0backend\venv" (
  echo [CHYBA] Backend neni nainstalovan.
  echo Spust nejprve: setup.bat
  pause
  exit /b 1
)
if not exist "%~dp0backend\.env" (
  echo [CHYBA] Chybi backend\.env.
  echo Spust nejprve: setup.bat
  pause
  exit /b 1
)
if not exist "%~dp0frontend\.env" (
  echo [CHYBA] Chybi frontend\.env.
  echo Spust nejprve: setup.bat
  pause
  exit /b 1
)
if not exist "%~dp0frontend\node_modules" (
  echo [CHYBA] Frontend zavislosti neinstalovane.
  echo Spust nejprve: setup.bat
  pause
  exit /b 1
)

REM --- Najit IP pro vypis ---
set "LOCAL_IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4.*: 192\." /C:"IPv4.*: 10\." /C:"IPv4.*: 172\."') do (
  if not defined LOCAL_IP set "LOCAL_IP=%%a"
)
set "LOCAL_IP=!LOCAL_IP: =!"
if "!LOCAL_IP!"=="" set "LOCAL_IP=localhost"

echo [1/2] Spoustim backend v novem okne...
start "KVIZ Backend (port 8001)" cmd /k "cd /d "%~dp0backend" && call venv\Scripts\activate.bat && uvicorn server:app --host 0.0.0.0 --port 8001"

echo [2/2] Spoustim frontend v novem okne (chvili to potrva nez nabehne)...
start "KVIZ Frontend (port 3000)" cmd /k "cd /d "%~dp0frontend" && yarn start"

echo.
echo ============================================================
echo   HRA BEZI!
echo ============================================================
echo.
echo   Moderator (ty):   http://localhost:3000
echo   Hraci (notebooky): http://!LOCAL_IP!:3000
echo.
echo   Vsechny notebooky musi byt na STEJNE WIFI siti.
echo.
echo   Pro ukonceni: zavri obe okna (backend + frontend),
echo   nebo stiskni Ctrl+C v kazdem z nich.
echo.

REM --- Pokus o automaticke otevreni v prohlizeci (po 5s) ---
echo Otevre se prohlizec za 8 sekund...
timeout /t 8 /nobreak >nul
start http://localhost:3000

echo.
echo Toto okno muzes zavrit. Backend a frontend bezi v jejich vlastnich oknech.
pause
