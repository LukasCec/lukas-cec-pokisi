# POK-ISI Study Lab

Súkromná študijná pomôcka na prípravu na (opravný) zápočet z predmetu **Pokročilé inteligentné systémy v informatike (POK-ISI)**.
Nie je to oficiálny Moodle ani skutočný test – banka obsahuje autorské otázky a rekonštrukcie štýlu, nie uniknuté znenie.

- čítanie Python kódu bez spustenia, výstupy, presná syntax argumentov,
- **dropdowny priamo v riadkoch kódu** (`code_fill`),
- ručné výpočty rozmerov (`(83, 10)`, `(83,)`), metrík a počtov fitov,
- grafy z dát v JSON, negované otázky (označ NEPRAVDIVÉ),
- tréning s okamžitým vysvetlením aj simulácia testu (voliteľný časovač),
- uložené otázky, fronta na zopakovanie, pokrok v `localStorage`.

Čisto klientská SPA: žiadny server, databáza, prihlasovanie, analytika ani API kľúče. Obsah je v JSON súboroch zabalených pri builde.

## Príkazy

Vyžaduje Node.js ≥ 22.18 (skript `validate:questions` používa natívne spúšťanie TypeScriptu v Node). Správca balíkov: **npm** (`package-lock.json`).

```bash
npm install                 # inštalácia
npm run dev                 # vývojový server (http://localhost:5173)
npm run build               # typecheck + produkčný build do dist/
npm run preview             # náhľad buildu
npm test                    # Vitest + React Testing Library
npm run typecheck           # tsc -b
npm run lint                # ESLint
npm run validate:questions  # validácia všetkých src/data/weeks/week*.json
```

## Technológie

React 19 + TypeScript + Vite 8, Tailwind CSS 4 (oficiálny plugin `@tailwindcss/vite`, žiadny `tailwind.config.js` z verzie 3),
React Router (`HashRouter`), Lucide ikony, Recharts pre grafy, Vitest + Testing Library.

### Prečo HashRouter

Adresy majú tvar `…/#/week/1`, `…/#/question/w01-004`. Statické hostingy (GitHub Pages, otvorenie `dist/` zo súborového servera)
nemajú SPA fallback na `index.html`, takže pri `BrowserRouter` by reload na `/week/1` skončil 404. S hashom funguje reload,
back/forward aj priamy odkaz na otázku bez akejkoľvek konfigurácie servera. Build používa `base: './'`, takže funguje aj z podpriečinka.

## Štruktúra

```
src/
  app/          App (router), StoreProvider (Context + reducer, perzistencia), store.ts (čistý reducer), ErrorBoundary
  data/         weeks/week01–03.json, registry.ts (import.meta.glob), validate.ts (runtime validácia), catalog.ts, labels.ts
  types/        Question (discriminated union), Attempt, Session
  components/
    layout/     AppLayout (ľavá navigácia / mobilná lišta), NoticeBar
    quiz/       QuestionCard, ChoiceQuestion, CodeFillQuestion, InlineCodeSelect, CodeLines, ShortAnswerQuestion,
                ChartView, DataTable, ExplanationAccordion, QuestionNavigator, BookmarkButton, …
    ui/         Button, Panel, ConfirmDialog, StatusBadge, FilterGroup
  pages/        Dashboard, WeekDetail, Practice (+ TestSummary), QuestionPage, Saved, Review, Settings
  lib/          scoring, normalizeAnswer, mixedQueue, session, storage, stats, rng, pythonTokens
  hooks/        useStartSession, useNow (časovač z deadline), useTheme, useUrlFilters, useStudy
  tests/        unit + komponentové + integračné testy
scripts/validate-questions.mjs
```

## Cesty

| Cesta | Obsah |
|---|---|
| `#/` | prehľad, pokračovanie v pokuse, súhrn pokroku, karty týždňov |
| `#/week/:weekId` | témy, filtre (téma/typ/obtiažnosť/pôvod/uložené/chybné/nezodpovedané), Trénovať / Simulácia testu |
| `#/practice/:weekId` | aktívny pokus (`:weekId` = číslo týždňa, `saved` alebo `review`) |
| `#/question/:id` | samostatná otázka podľa stabilného ID, napr. `#/question/w01-004` |
| `#/saved` | uložené otázky (vyhľadávanie, filtre, zoradenie – filtre sú v URL) |
| `#/review` | otázky s poslednou chybnou/čiastočnou odpoveďou, prípadne nikdy nezodpovedané |
| `#/settings` | téma, miešanie, bodovanie, zalamovanie kódu, export/import, reset |

## Ako pridať nový týždeň (napr. `week04.json`)

Quiz renderer ani žiadny iný kód netreba meniť.

1. Vytvor `src/data/weeks/week04.json` s rovnakou schémou ako `week01.json`:
   ```json
   {
     "schemaVersion": 1,
     "week": 2,
     "title": "Výber príznakov a redukcia dimenzionality",
     "description": "…",
     "sources": [{ "title": "POK-ISI — Cvičenie 2", "url": "https://…" }],
     "questions": [ { "id": "w02-001", "type": "theory_single", "topic": "pca", "difficulty": "medium",
                      "origin": "course_inspired", "prompt": "…", "explanation": "…",
                      "options": [{ "id": "o1", "text": "…", "explanation": "…" }, …],
                      "correctOptionIds": ["o1"] } ]
   }
   ```
   - ID otázok musia byť **globálne unikátne** (konvencia `wNN-XXX`) a po zverejnení sa nemenia – na ne sa viažu uložené otázky a história.
   - `week` musí byť skutočné číslo týždňa (Week 6 neexistuje, nečísluj Week 7 na 6).
2. Spusti `npm run validate:questions` – vypíše chyby s názvom súboru a ID otázky.
3. `npm run dev` – týždeň sa automaticky načíta (`import.meta.glob('./weeks/week*.json', { eager: true })`), karta prestane byť „pripravuje sa“.
4. Voliteľne doplň čitateľné názvy nových tém v `src/data/labels.ts` (`TOPIC_LABELS`); bez nich sa zobrazí identifikátor.

Chybný súbor sa nenačíta vôbec (žiadne tiché „falošné“ otázky) a v aplikácii sa zobrazí chybové hlásenie so súborom a ID.

### Podporované typy otázok

| `type` | Povinné polia navyše |
|---|---|
| `theory_single`, `true_false`, `code_single` | `options`, `correctOptionIds` (práve 1); `code_single` aj `code`; `true_false` práve 2 možnosti |
| `theory_multi`, `code_multi`, `graph_multi` | `options`, `correctOptionIds` (≥ 1), voliteľne `instruction: select_true \| select_false`; `code_multi` aj `code`; `graph_multi` aj `chart` |
| `code_fill` | `code` s tokenmi `{{b1}}`, `{{b2}}`…, `blanks: [{ id, options, correctOptionId, explanation }]` – každý token práve raz, žiadny osirelý blank |
| `short_answer` | `fields: [{ id, label, kind: integer \| number \| shape, expected, explanation, tolerance? }]`; `shape` je pole dimenzií (`[83]` = `(83,)`) |

Pri `select_false` sú `correctOptionIds` možnosti, ktoré treba **označiť** (nepravdivé tvrdenia) – UI ich už ďalej nenegovuje.
`chart`: `{ kind: "line" | "bar", xLabel, yLabel, x: [...], series: [{ name, values }], yMin?, yMax?, caption? }`, dĺžka `values` = dĺžka `x`.
Voliteľná `table`: `{ headers: string[], rows: (string|number)[][] }`. Texty sú plain text (zachovávajú sa nové riadky, žiadne HTML).
Nový typ grafu sa pridá rozšírením `ChartData.kind` v `src/types/question.ts`, validátora a `ChartView` – existujúce súbory ostanú platné.

## Hodnotenie (tréningové, nie oficiálne)

- jedna odpoveď / pravda-nepravda: 1 alebo 0,
- viac odpovedí: predvolene prísne (1 bod iba za presnú množinu), voliteľne čiastkovo `max(0, TP/|správne| − FP/|nesprávne|)`,
- `code_fill` a `short_answer`: podiel správnych medzier/polí (nevyplnené = 0, záporné body nie sú),
- každá otázka max. 1 bod; režim bodovania sa ukladá s každým pokusom a spätne sa neprepočítava.

## Miešanie

`buildMixedQueue(questions, seed, filters, limit)` (v `src/lib/mixedQueue.ts`) – čistá funkcia so seedovaným RNG (mulberry32, Fisher–Yates na kópiách).
Rodiny: *theory* (single+multi), *code_read* (single+multi), *code_fill*, *short_answer*, *true_false*, *graph_multi*.
Rodiny sa vyberajú vážene podľa zostávajúcich počtov s kontrolou realizovateľnosti, takže ak existuje poradie bez dvoch rovnakých rodín za sebou,
vždy sa nájde (aj v režime „poradie z banky“). Ak neexistuje (napr. filter len `code_fill`), žiadna otázka sa nestratí a aplikácia to oznámi.
Simulácia s limitom vyberá vyvážene naprieč témami bez opakovania. Poradie otázok, možností aj ponúk v dropdownoch sa uloží s pokusom.

## Ukladanie dát

Kľúče v `localStorage` (verzované obálkou `{ v: 1, data }`):

| kľúč | obsah |
|---|---|
| `pokisi:v1:saved` | `{ [questionId]: savedAt }` |
| `pokisi:v1:attempts` | odovzdané výsledky: `questionId, attemptId, answer, score, fullyCorrect, status, answeredAt, scoringMode, mode` |
| `pokisi:v1:active` | rozpracovaný pokus: režim, výber, poradie, poradie možností/ponúk, index, rozpracované odpovede, vyhodnotené, označené, seed, `startedAt`, `deadline` |
| `pokisi:v1:settings` | téma, miešanie, bodovanie, zalamovanie kódu, veľkosť testu, časovač |

Poškodené dáta → bezpečné predvolené hodnoty + upozornenie (bez pádu). Chyby `QuotaExceededError`/`SecurityError` sa zobrazia ako varovanie.
Neznáme ID (po úprave banky) sa v UI ignorujú. Zmeny z inej karty sa synchronizujú cez `storage` event.
`localStorage` pretrvá po zatvorení prehliadača na rovnakom origine a profile, ale vymaže sa pri čistení údajov, v anonymnom okne alebo pri zmene domény
a neprenáša sa medzi zariadeniami – na to slúži export/import zálohy v Nastaveniach.

## Obmedzenia

- Nie je to PWA – offline funguje len už načítaná stránka, bez service workera.
- Python sa nespúšťa; ukážky sú text na analýzu (žiadne `eval`, `new Function` ani `dangerouslySetInnerHTML`).
- Žiadny Playwright E2E test; responzivita bola overená manuálne v prehliadači (360 px, desktop), logika a komponenty unit/integračnými testami v jsdom.
