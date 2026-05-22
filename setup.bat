@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title KVIZ.LAN - Prvni nastaveni

echo ============================================================
echo   KVIZ.LAN - Prvni nastaveni (spustit jednou)
echo ============================================================
echo.

REM --- Kontrola Pythonu ---
where python >nul 2>&1
if errorlevel 1 (
  echo [CHYBA] Python neni nainstalovany nebo neni v PATH.
  echo Stahni: https://www.python.org/downloads/
  echo POZOR pri instalaci zaskrtni "Add Python to PATH"!
  pause
  exit /b 1
)
echo [OK] Python nalezen.

REM --- Kontrola Node.js ---
where node >nul 2>&1
if errorlevel 1 (
  echo [CHYBA] Node.js neni nainstalovany.
  echo Stahni: https://nodejs.org/
  pause
  exit /b 1
)
echo [OK] Node.js nalezen.

REM --- Yarn ---
where yarn >nul 2>&1
if errorlevel 1 (
  echo [INFO] Instaluji yarn globalne...
  call npm install -g yarn
  if errorlevel 1 (
    echo [CHYBA] yarn se nepodarilo nainstalovat.
    pause
    exit /b 1
  )
)
echo [OK] Yarn nalezen.

REM --- MongoDB upozorneni ---
echo.
echo [POZN.] Ujisti se, ze ti bezi MongoDB Community na localhost:27017
echo         (nainstaluj z https://www.mongodb.com/try/download/community)
echo.

REM --- Backend setup ---
echo [1/4] Pripravuji backend...
cd /d "%~dp0backend"
if not exist venv (
  echo   Vytvarim Python venv...
  python -m venv venv
)
echo   Aktivuji venv a instaluji zavislosti...
call venv\Scripts\activate.bat
pip install --upgrade pip >nul
if exist requirements-local.txt (
  pip install -r requirements-local.txt
) else (
  pip install -r requirements.txt
)
if errorlevel 1 (
  echo [CHYBA] Instalace Python zavislosti selhala.
  echo.
  echo Mozne reseny:
  echo   1) Zkontroluj, ze mas Python 3.10-3.13 (prikaz: python --version)
  echo   2) Smaz slozku backend\venv a spust setup.bat znovu
  echo   3) Zkus rucne: cd backend, venv\Scripts\activate, pip install fastapi uvicorn motor pydantic python-dotenv
  pause
  exit /b 1
)

REM --- Backend .env ---
if not exist .env (
  echo   Vytvarim backend\.env...
  (
    echo MONGO_URL="mongodb://localhost:27017"
    echo DB_NAME="quiz_db"
    echo CORS_ORIGINS="*"
  ) > .env
  echo   [OK] backend\.env vytvoren.
) else (
  echo   [OK] backend\.env uz existuje, preskakuji.
)

cd /d "%~dp0"

REM --- Frontend setup ---
echo.
echo [2/4] Pripravuji frontend...
cd /d "%~dp0frontend"
echo   Spoustim yarn install (chvili to potrva)...
call yarn install
if errorlevel 1 (
  echo [CHYBA] yarn install selhal.
  pause
  exit /b 1
)

REM --- Najit IP adresu ---
echo.
echo [3/4] Hledam tvou IP adresu...
set "LOCAL_IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4.*: 192\." /C:"IPv4.*: 10\." /C:"IPv4.*: 172\."') do (
  if not defined LOCAL_IP set "LOCAL_IP=%%a"
)
set "LOCAL_IP=!LOCAL_IP: =!"

if "!LOCAL_IP!"=="" (
  echo   Nepodarilo se najit IP, pouziju localhost.
  set "LOCAL_IP=localhost"
) else (
  echo   [OK] Tva IP: !LOCAL_IP!
)

REM --- Frontend .env ---
if not exist .env (
  echo.
  echo [4/4] Vytvarim frontend\.env...
  echo   Pouziji backend URL: http://!LOCAL_IP!:8001
  (
    echo REACT_APP_BACKEND_URL=http://!LOCAL_IP!:8001
    echo WDS_SOCKET_PORT=0
  ) > .env
  echo   [OK] frontend\.env vytvoren.
) else (
  echo [4/4] frontend\.env uz existuje, preskakuji.
  echo       Pokud chces zmenit IP pro WiFi hru, smaz frontend\.env a spust setup znovu.
)

cd /d "%~dp0"

echo.
echo ============================================================
echo   HOTOVO! Vse je nastavene.
echo ============================================================
echo.
echo   Pro spusteni hry pouzij: start-quiz.bat
echo.
echo   Hraci se pripoji na: http://!LOCAL_IP!:3000
echo.
echo   POZN: Pokud Windows Defender zobrazi vystrahu o firewall,
echo         klikni POVOLIT pristup (Allow access).
echo.
pause
