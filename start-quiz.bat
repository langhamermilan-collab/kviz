@echo off
title KVIZ.LAN - Launcher

echo ============================================================
echo   KVIZ.LAN - Spousti se backend + frontend
echo ============================================================
echo.

REM === Kontroly ===
if not exist "%~dp0backend\venv" goto NO_VENV
if not exist "%~dp0backend\.env" goto NO_BACKEND_ENV
if not exist "%~dp0frontend\.env" goto NO_FRONTEND_ENV
if not exist "%~dp0frontend\node_modules" goto NO_NODE_MODULES
if not exist "%~dp0_run_backend.bat" goto NO_HELPER
if not exist "%~dp0_run_frontend.bat" goto NO_HELPER

echo [1/2] Spoustim backend v novem okne...
start "" "%~dp0_run_backend.bat"

echo [2/2] Spoustim frontend v novem okne...
start "" "%~dp0_run_frontend.bat"

echo.
echo ============================================================
echo   HRA SE SPOUSTI! (frontend nabiha cca 30-60 sekund)
echo ============================================================
echo.
echo Moderator (ty):     http://localhost:3000
echo.
echo Tve IP adresy (pro hosty na WiFi):
ipconfig | findstr /R /C:"IPv4.*: 192\." /C:"IPv4.*: 10\." /C:"IPv4.*: 172\."
echo.
echo Hraci se pripoji na: http://TVA-IP:3000
echo (vsechny notebooky musi byt na stejne WiFi)
echo.
echo Otevre se prohlizec za 15 sekund...
timeout /t 15 /nobreak >nul
start http://localhost:3000

echo.
echo Toto okno muzes zavrit.
echo Pro vypnuti: zavri obe okna 'KVIZ Backend' a 'KVIZ Frontend'.
goto END

:NO_VENV
echo [CHYBA] Backend neni nainstalovan (chybi backend\venv).
echo Spust nejprve: setup.bat
goto END

:NO_BACKEND_ENV
echo [CHYBA] Chybi backend\.env. Spust setup.bat.
goto END

:NO_FRONTEND_ENV
echo [CHYBA] Chybi frontend\.env. Spust setup.bat.
goto END

:NO_NODE_MODULES
echo [CHYBA] Frontend zavislosti neinstalovane. Spust setup.bat.
goto END

:NO_HELPER
echo [CHYBA] Chybi _run_backend.bat nebo _run_frontend.bat.
echo Pravdepodobne jsi nezaktualizoval(a) repo. Udelej git pull.
goto END

:END
echo.
pause >nul
