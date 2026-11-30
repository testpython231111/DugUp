# Feature Spec 22: Julefigur og Christmas Camp i desember

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om en desember-figur og automatisk julevalg)._

## 1. Goal
En figur som bare kan låses opp i desember, og Christmas Camp som standard i desember for spillere som ikke har valgt plass selv. **Ikke med:** nye plasser, endringer i de andre figurene, snø på andre plasser og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **Figuren:** `santa`, «Father Christmas». Rød lue med hvit pelskant og dusk, hvitt skjegg, rød frakk med svart belte, gullspenne og hvit kant nederst, hvite hansker, røde bukser og svarte støvler. Samme oppskrift som de andre figurene: en palett pluss nye rader i torsoen (12×14). Står før Golden Digger i Wardrobe.
- **Mål:** ny måltype `december`: «Play a dig in December». Telles fra de lagrede resultatene (`dugup:daily:ÅÅÅÅ-12-DD`), som allerede finnes for daglige og tidligere digs. Ingen ny lagring. Practice lagres ikke og teller derfor ikke (invariant 4). En dig fra desember som spilles som Past dig i januar, teller også, fordi den lagres under desember-datoen. Når figuren er låst opp, beholdes den for alltid, fordi resultatene aldri slettes.
- **Fremdrift for mål:** `skinHave`/`skinUnlocked` er erstattet av `goalHave(req, pr)` og `goalMet(req, pr)`, der `pr = progress()` (stats, antall funn i museet og antall desember-digs) leses én gang. Nye måltyper og andre ting med mål (Spec 23–25) kan bruke de samme funksjonene.
- **Christmas Camp i desember:** `defaultSite(dato)` gir `yule` i desember og `meadow` ellers. `currentSite()` bruker den bare når `dugup:site` mangler eller er ukjent. Den som har valgt en plass selv, også Meadow, beholder valget. Lagret format er uendret (invariant 5). Siden bytter plass ved neste lasting etter midnatt, ikke mens den står åpen.
- Wardrobe sier fra om julevalget i teksten over plassene.

## 3. Implementation Details & Scope Boundaries
- **Endres:** `js/app.js` (`SKINS`, `REQ_TEXT`, `progress`/`goalHave`/`goalMet`, `defaultSite`, `currentSite`, test-hook), `index.html` (teksten over plassene), `tools/check.mjs` (tester), `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** `SPR`, `PAL`, Scene, Sound, `SITES` og backup-formatet.
- Testen som sa at uten valg gir `meadow`, må bruke `defaultSite()`. Ellers blir den rød hver desember, og GitHub Action kjører den daglig.

## 4. Verification Checklist
- [x] Test: `defaultSite` gir `yule` 1. og 31. desember og `meadow` 30. november og 1. januar. Et lagret valg (også `meadow`) vinner.
- [x] Test: et resultat fra `dugup:daily:2026-12-05` låser opp `santa`, mens et fra 30. november ikke gjør det.
- [x] Test: figurtesten godtar `december` som måltype.
- [x] Forstørret tegning av figuren ved siden av Explorer. Fire varianter av lua ble prøvd. Den første hadde dusken løs fra lua, og den valgte har dusken bak i ørehøyde. Armene dekker det meste av frakken, som på de andre figurene, så frakken har belte og hvit kant nederst og hvite hansker i stedet for en stripe ned midten.
- [x] Headless Edge med falsk dato: 1. desember uten valg gir Christmas Camp, og med valgt Meadow gir det Meadow. 30. november gir Meadow. Wardrobe viser figuren som låst med målet, og som låst opp etter en dig i desember. Ingen konsollfeil.
- [x] `npm test` grønn (39).
- [x] `06-progress-tracker.md` oppdatert.
