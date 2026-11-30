# Redesign Informačního systému FAČR (IS FAČR) – Prototyp

Interaktivní webový prototyp vytvořený v rámci bakalářské práce. Cílem projektu je návrh moderního, přehledného, přístupného a plně responzivního rozhraní pro veřejný portál, administraci fotbalových klubů, panel rozhodčích a elektronický zápis o utkání.

Aplikace je postavena na čistém **HTML5, CSS3 a Vanilla JavaScriptu** (architektura oddělující datový model a jednotlivé pohledy) bez nutnosti backendového serveru. Data jsou spravována centrálně v `js/db.js` a veškeré změny se ukládají lokálně do prohlížeče přes `localStorage`.

---

## Hlavní funkce prototypu

### 1. Veřejný portál
* **Úvodní rozcestník (`portal.html`):** Globální vyhledávání s živým našeptávačem (autocomplete) napříč soutěžemi, kluby a hráči.
* **Soutěže a tabulky (`public-league.html`):** Aktuální tabulka 9. ligy mužů – skupina B, rozpis utkání a výsledky.
* **Kluby a hráči (`public-clubs.html`, `public-club.html`, `public-players.html`):** Adresář klubů s detaily, soupiskami a stránkovanou databází 150 hráčů.
* **Detail utkání (`public-match.html`):** Třísloupcový přehled odehraného utkání (sestavy obou týmů po stranách, časová osa událostí včetně střídání a vlastních branek uprostřed).

### 2. Autentizace a správa rolí (`login.html`)
* **Demo účty:** Přihlášení za 3 rozhodčí (*Tomáš Mutný, Lukáš Král, Petr Novotný*) a 3 administrátory klubů (*TJ Prusinovice, FC Kostelec u Holešova, TJ Sokol Rymice B*).
* **Ochrana přístupu a oprávnění:** Oddělený přístup do klubové sekce a panelu rozhodčích. V zápisu může přihlášený klub upravovat a potvrzovat pouze svou vlastní sestavu.

### 3. Administrace klubu (`dashboard.html`, `players.html`)
* Dynamický přehled klubu podle přihlášeného účtu (statistiky, pořadí v tabulce, správci a žádosti klubu).
* Přehled utkání klubu s přímým proklikem do zápisu.
* Evidence hráčů s filtrováním podle stavu členství, registrací nového hráče a exportem do CSV.

### 4. Panel rozhodčího (`referee.html`)
* Výpis delegovaných utkání konkrétního přihlášeného rozhodčího.
* **Ověření totožnosti hráče:** Rychlá kontrola platnosti fotografie a členství před utkáním podle jména nebo ID.

### 5. Modul Zápis o utkání (`index.html`)
* **Řízený průchod fázemi:** *Před zápasem → 1. poločas → 2. poločas → Kontrola → Uzavření* (s možností vrátit se o krok zpět před uzavřením).
* **Správa sestav a soupisek (`js/lineups.js`):** Rychlé přepínače brankáře (`B`), kapitána (`K`) a přesunu mezi základem a lavičkou (`↓`/`↑`), podpora Drag & Drop, výběr hráčů z kádru klubu a validace 11 hráčů před potvrzením.
* **Průběh utkání (`js/match.js`):** Zápis gólů (včetně penalt a vlastních branek připisovaných soupeři), karet a střídání (filtrování pouze hráčů na hřišti a dostupných náhradníků), automatická nabídka červené karty při druhé žluté a průběžné ukládání odměn i zprávy rozhodčího.
* **Živá synchronizace:** Po uzavření zápisu se výsledek, střelci, sestavy i tabulka soutěže okamžitě aktualizují ve veřejné části portálu.

### 6. Mobilní verze a responzivita
* Automatická horní lišta s výsuvným bočním menu (drawer) na mobilních zařízeních (`≤ 820 px`) a přizpůsobení výsledkové tabule, časové osy i dialogů pro dotykové ovládání.

---

## Struktura projektu

```text
├── portal.html          # Hlavní vstupní stránka veřejného portálu
├── login.html           # Přihlášení, registrace a migrace účtu
├── dashboard.html       # Rozcestník pro administrátora klubu
├── players.html         # Evidence hráčů přihlášeného klubu a CSV export
├── referee.html         # Panel rozhodčího (delegace a ověření totožnosti)
├── index.html           # Interaktivní modul Zápis o utkání
├── public-league.html   # Veřejná tabulka a rozpis soutěže
├── public-clubs.html    # Veřejný adresář klubů
├── public-club.html     # Veřejný profil klubu
├── public-players.html  # Veřejná databáze hráčů
├── public-match.html    # Veřejný detail odehraného zápasu
├── css/
│   └── styles.css       # Sdílený design systém, komponenty a responzivita
└── js/
    ├── db.js            # Testovací databáze, synchronizace, auth lišta a mobilní menu
    ├── store.js         # Datový model, oprávnění a validační pravidla zápisu
    ├── lineups.js       # Vykreslování a správa sestav a realizačních týmů
    └── match.js         # Vykreslování výsledkové tabule, časové osy a událostí