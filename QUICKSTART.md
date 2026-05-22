# KVÍZ.LAN — Rychlé spuštění na Windows

## 🚀 První spuštění

1. **Nainstaluj jednou:**
   - [Python 3.11+](https://www.python.org/downloads/) ✅ zaškrtni „Add Python to PATH"
   - [Node.js LTS](https://nodejs.org/)
   - [MongoDB Community](https://www.mongodb.com/try/download/community) (běží automaticky jako služba)

2. **Klonuj projekt z GitHubu** (jedním z těchto způsobů):
   ```bash
   git clone https://github.com/TVOJE-JMENO/NAZEV-REPA.git
   cd NAZEV-REPA
   ```

3. **Dvojklik na `setup.bat`** (jen jednou) — automaticky:
   - vytvoří Python venv + nainstaluje závislosti
   - nainstaluje yarn + frontend node_modules
   - vytvoří `backend\.env` a `frontend\.env`
   - **automaticky detekuje tvou WiFi IP** a předvyplní ji pro multiplayer

4. **Dvojklik na `start-quiz.bat`** — kdykoli chceš hrát.
   - Otevřou se dvě okna (backend + frontend)
   - Po 8s se automaticky otevře `http://localhost:3000` v prohlížeči
   - Hráči se připojí na `http://TVOJE-IP:3000`

## ⏹️ Vypnutí

Zavři okna `KVIZ Backend` a `KVIZ Frontend` (křížkem v rohu) nebo dej Ctrl+C v každém z nich.

## 🛜 Multiplayer přes WiFi — checklist

- [ ] Všechny notebooky na **stejné WiFi** síti
- [ ] **Firewall** povolen pro `python.exe` a `node.exe` (Windows Defender se zeptá při prvním běhu — klikni **Povolit**)
- [ ] Hráči v prohlížeči otevřou: `http://<tvoje-IP>:3000`
  - tvoji IP zjistíš v `cmd` příkazem `ipconfig` (IPv4 Address)

## 🆘 Něco nefunguje?

| Problém | Řešení |
|---|---|
| `setup.bat` říká „Python not found" | Přeinstaluj Python a zaškrtni „Add to PATH" |
| Hráč: „Network error / nepřipojím se" | Firewall blokuje, nebo má v URL špatnou IP. Otevři `frontend\.env` a zkontroluj. |
| Backend pádí „Connection refused MongoDB" | MongoDB služba neběží. `services.msc` → najdi MongoDB → Start |
| Otázky s háčky se rozsypou | CSV ulož jako **UTF-8** (v Excelu „CSV UTF-8") |
| Vše vypadá staré (změny se neprojeví) | Backend i frontend mají hot-reload, ale pro jistotu restart obou oken |

## 🔄 Změna WiFi (jiná IP)

Když přejdeš na jinou WiFi, IP se změní. Stačí:
1. Smaž `frontend\.env`
2. Spusť znovu `setup.bat`
3. IP se přepíše a `start-quiz.bat` poběží správně

## 📝 Vytváření otázek

Stáhni si šablony rovnou z běžící aplikace (karta „Vytvořit hru" → tlačítka „Stáhnout šablony"), nebo z GitHub repa složka `templates/`:
- `templates/sablona-prazdna.json` — kostra 5 kol × 10 otázek
- `templates/priklad-vyplneny.json` — funkční ukázka
- `templates/NAVOD.md` — kompletní návod k formátu
