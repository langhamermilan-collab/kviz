@echo off
title KVIZ.LAN - Setup

echo ============================================================
echo   KVIZ.LAN - Prvni nastaveni
echo ============================================================
echo.

REM === 1. Kontrola Pythonu ===
where python >nul 2>&1
if errorlevel 1 goto NO_PYTHON
echo [OK] Python nalezen.

REM === 2. Kontrola Node.js ===
where node >nul 2>&1
if errorlevel 1 goto NO_NODE
echo [OK] Node.js nalezen.

REM === 3. Yarn ===
where yarn >nul 2>&1
if errorlevel 1 (
  echo [INFO] Instaluji yarn globalne...
  call npm install -g yarn
  if errorlevel 1 goto YARN_INSTALL_FAIL
)
echo [OK] Yarn nalezen.

echo.
echo [POZN] Ujisti se, ze MongoDB bezi na localhost:27017
echo        (stahni https://www.mongodb.com/try/download/community pokud chybi)
echo.

REM === 4. Backend ===
echo [1/4] Pripravuji backend...
cd /d "%~dp0backend"
if errorlevel 1 goto NO_BACKEND_DIR

if not exist venv (
  echo   Vytvarim Python venv...
  python -m venv venv
  if errorlevel 1 goto VENV_FAIL
)

call venv\Scripts\activate.bat
if errorlevel 1 goto ACTIVATE_FAIL

echo   Instaluji Python balicky...
python -m pip install --upgrade pip
if exist requirements-local.txt (
  python -m pip install -r requirements-local.txt
) else (
  python -m pip install -r requirements.txt
)
if errorlevel 1 goto PIP_FAIL

REM Backend .env
if not exist .env (
  echo   Vytvarim backend\.env...
  > .env echo MONGO_URL="mongodb://localhost:27017"
  >> .env echo DB_NAME="quiz_db"
  >> .env echo CORS_ORIGINS="*"
  echo   [OK] backend\.env vytvoren.
) else (
  echo   [OK] backend\.env uz existuje.
)

cd /d "%~dp0"

REM === 5. Frontend ===
echo.
echo [2/4] Pripravuji frontend (chvili to potrva)...
cd /d "%~dp0frontend"
if errorlevel 1 goto NO_FRONTEND_DIR

call yarn install
if errorlevel 1 goto YARN_FAIL

REM Frontend .env
if not exist .env (
  echo   Vytvarim frontend\.env...
  > .env echo REACT_APP_BACKEND_URL=http://localhost:8001
  >> .env echo WDS_SOCKET_PORT=0
  echo   [OK] frontend\.env vytvoren (zatim localhost).
) else (
  echo   [OK] frontend\.env uz existuje.
)

cd /d "%~dp0"

echo.
echo ============================================================
echo   [3/4] Hotovo! Nasleduje napoveda pro WiFi hru.
echo ============================================================
echo.
echo Tva IP adresa (pro hosty na WiFi):
ipconfig | findstr /R /C:"IPv4.*: 192\." /C:"IPv4.*: 10\." /C:"IPv4.*: 172\."
echo.
echo Pokud chces hrat s ostatnimi pres WiFi, otevri soubor:
echo   frontend\.env
echo a zmen radek na:
echo   REACT_APP_BACKEND_URL=http://TVA-IP:8001
echo (pouzij jednu z IP z vypisu nahore, napr. 192.168.1.42)
echo.
echo Hraci se pak pripoji na: http://TVA-IP:3000
echo.
echo ============================================================
echo   [4/4] Pro spusteni hry pouzij: start-quiz.bat
echo ============================================================
goto END

:NO_PYTHON
echo.
echo [CHYBA] Python neni nainstalovany nebo neni v PATH.
echo Stahni z: https://www.python.org/downloads/
echo POZOR: pri instalaci zaskrtni "Add Python to PATH"!
goto END

:NO_NODE
echo.
echo [CHYBA] Node.js neni nainstalovany.
echo Stahni z: https://nodejs.org/
goto END

:YARN_INSTALL_FAIL
echo.
echo [CHYBA] Yarn se nepodarilo nainstalovat.
echo Zkus rucne: npm install -g yarn
goto END

:NO_BACKEND_DIR
echo.
echo [CHYBA] Slozka backend\ nenalezena.
echo Spoustis setup.bat ze spravne slozky? (Ma byt vedle slozek backend\ a frontend\)
goto END

:NO_FRONTEND_DIR
echo.
echo [CHYBA] Slozka frontend\ nenalezena.
goto END

:VENV_FAIL
echo.
echo [CHYBA] Vytvoreni Python venv selhalo.
echo Mozna mas omezena prava nebo poskozenou instalaci Pythonu.
goto END

:ACTIVATE_FAIL
echo.
echo [CHYBA] Aktivace venv selhala.
echo Smaz slozku backend\venv a spust setup.bat znovu.
goto END

:PIP_FAIL
echo.
echo [CHYBA] Instalace Python balicku selhala.
echo Reseny:
echo   1) Smaz slozku backend\venv (cd backend, rmdir /s /q venv)
echo   2) Zkontroluj verzi Pythonu: python --version (doporucena 3.10-3.13)
echo   3) Spust setup.bat znovu
goto END

:YARN_FAIL
echo.
echo [CHYBA] yarn install selhal.
echo Zkus rucne: cd frontend, yarn install
goto END

:END
echo.
echo (Stiskni libovolnou klavesu pro zavreni okna)
pause >nul
