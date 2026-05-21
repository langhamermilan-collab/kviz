# KVÍZ.LAN – Návod k vytváření otázek

## 📁 Soubory v této složce (`/app/templates/`)

| Soubor | K čemu |
|---|---|
| `sablona-prazdna.json` | **Hlavní šablona** – 5 kol × 10 otázek, jen vyplň text. Doporučeno. |
| `sablona-prazdna.csv` | CSV varianta (jen 2 kola, doplň zbývající 3) – otevře se v Excelu / Google Sheets |
| `priklad-vyplneny.json` | Plně vyplněný ukázkový kvíz (5 kol o ČR, historii, přírodě, sportu, mixu) |
| `NAVOD.md` | Tento soubor |

## ✏️ Postup
1. Stáhni si `sablona-prazdna.json` (nebo `.csv`)
2. Otevři v poznámkovém bloku / VS Code / Notepad++ (JSON) nebo Excelu (CSV)
3. Vyplň otázky, varianty, správné odpovědi
4. Ulož soubor
5. V appce → karta **„Vytvořit hru"** → tlačítko **„Nahrát soubor"** → vyber svůj soubor

## 🎯 4 typy otázek

| `type` | Co to dělá | Hodnocení | Pole co používá |
|---|---|---|---|
| `mc` | Výběr a–e (max 5 možností) | **Automaticky 1 b. za správnou** | `options[]`, `correct` ('A'/'B'/'C'/'D'/'E') |
| `open` | Otevřená odpověď (textarea) | Moderátor: **0 / 0,5 / 1 b.** | `note` (správná odpověď jen pro tebe) |
| `multi` | Více odpovědí oddělených čárkou | Moderátor: **0 / 0,5 / 1 b.** | `note` |
| `guess` | Tipovací (jakýkoli text) | Moderátor: **0 / 1 / 2 b.** | `note` (volitelná správná odpověď) |

## 🖼️ Obrázky v otázkách
- Přidej pole `"image": "https://..."` k libovolné otázce
- URL musí být veřejný odkaz na .png/.jpg/.gif/.webp
- Doporučené hostingy: imgur.com, postimg.cc, jakákoli vlastní URL
- Obrázek se zobrazí hráčům i moderátorovi

## 📋 Struktura JSON
```json
{
  "title": "Název tvého kvízu",
  "rounds": [
    {
      "title": "Název kola 1",
      "questions": [ {...}, {...}, ... 10 otázek ]
    },
    ... 5 kol celkem
  ]
}
```

## 📊 Struktura CSV
Sloupce v pořadí: `round, type, text, option_a, option_b, option_c, option_d, option_e, correct, note, image`

- `round` = číslo kola (1-5)
- `type` = `mc` / `open` / `multi` / `guess`
- `text` = text otázky
- `option_a..e` = jen pro typ `mc` (jinak nech prázdné)
- `correct` = jen pro `mc`, hodnota 'A'/'B'/'C'/'D'/'E'
- `note` = poznámka pro tebe (správná odpověď u open/multi/guess)
- `image` = URL obrázku (volitelné)

**Pro Excel**: ulož jako CSV UTF-8, aby fungovala diakritika.

## ⚠️ Časté chyby
- ❌ JSON: na konci řádku je čárka, ale nesmí být před `]` nebo `}` (validátor: jsonlint.com)
- ❌ MC otázka má jen 3 možnosti, ale ty zadáváš `"correct": "D"` → musíš mít alespoň D možnost
- ❌ CSV s diakritikou bez UTF-8 → otázky se zobrazí rozsypaně
- ❌ Obrázek URL vyžaduje HTTPS (ne HTTP)

## 🚀 Jak hru spustit
1. Vytvoříš místnost → dostaneš 5místný kód (např. `ABCD2`)
2. Hráči otevřou hlavní URL aplikace → karta „Připojit se" → zadají kód + přezdívku
3. Jakmile jsou všichni v lobby, klikneš „Spustit hru"
4. Procházíš otázkami, hráči odpovídají (mohou se vracet a měnit)
5. Klikneš „Uzamknout kolo" → otevře se panel hodnocení
6. U open/multi/guess klikáš body 0 / 0,5 / 1 / 2 podle pravidel
7. „Zobrazit výsledky" → ukáže žebříček po kole
8. „Začít kolo X+1" → další kolo
9. Po 5. kole → celkové finále
