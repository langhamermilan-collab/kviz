@echo off
title KVIZ.LAN - Launcher

echo ============================================================
echo   KVIZ.LAN - Spousti se backend + frontend
echo ============================================================
echo.

REM === Checks ===
if not exist "%~dp0backend\venv" goto NO_VENV
if not exist "%~dp0backend\.env" goto NO_BACKEND_ENV
if not exist "%~dp0frontend\.env" goto NO_FRONTEND_ENV
if not exist "%~dp0frontend\node_modules" goto NO_NODE_MODULES

echo [1/2] Spoustim backend v novem okne...
start "KVIZ Backend (port 8001)" cmd /k "cd /d "%~dp0backend" && call venv\Scripts\activate.bat && uvicorn server:app --host 0.0.0.0 --port 8001"

echo [2/2] Spoustim frontend v novem okne (chvili to potrva)...
start "KVIZ Frontend (port 3000)" cmd /k "cd /d "%~dp0frontend" && yarn start"

echo.
echo ============================================================
echo   HRA SE SPOUSTI!
echo ============================================================
echo.
echo Moderator (ty):    http://localhost:3000
echo.
echo Tve IP adresy (pro hosty na WiFi):
ipconfig | findstr /R /C:"IPv4.*: 192\." /C:"IPv4.*: 10\." /C:"IPv4.*: 172\."
echo.
echo Hraci se pripoji na: http://TVA-IP:3000
echo (vsechny notebooky musi byt na stejne WiFi)
echo.
echo Otevre se prohlizec za 10 sekund...
timeout /t 10 /nobreak >nul
start http://localhost:3000

echo.
echo Toto okno muzes zavrit. Backend a frontend bezi v jejich oknech.
echo Pro vypnuti: zavri obe okna 'KVIZ Backend' a 'KVIZ Frontend'.
goto END

:NO_VENV
echo [CHYBA] Backend neni nainstalovan (chybi backend\venv).
echo Spust nejprve: setup.bat
goto END

:NO_BACKEND_ENV
echo [CHYBA] Chybi backend\.env.
echo Spust nejprve: setup.bat
goto END

:NO_FRONTEND_ENV
echo [CHYBA] Chybi frontend\.env.
echo Spust nejprve: setup.bat
goto END

:NO_NODE_MODULES
echo [CHYBA] Frontend zavislosti neinstalovane (chybi frontend\node_modules).
echo Spust nejprve: setup.bat
goto END

:END
echo.
pause >nul
