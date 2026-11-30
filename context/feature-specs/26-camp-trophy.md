# Feature Spec 26: Trofé i leiren

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om et trofé i leiren)._

## 1. Goal
Det beste funnet i museet står utstilt i leiren, så samlingen synes i spillet og ikke bare i museet. Det skjer automatisk, uten valg og uten mål. **Ikke med:** et eget valg av hvilket funn som vises, flere trofeer, og endringer i museet eller spillreglene.

## 2. Design & Architecture Decisions
- **Plass:** oppå forsyningskassa til høyre for teltet, på en liten rød pute. Kassa finnes i alle leirer og på alle bredder, og ingenting annet dekker den. Kjæledyret (Spec 24) sitter til høyre for kassa og dekker bare kassa med halen, ikke trofeet. Med snø (Christmas Camp) står puten på snøen, og snøhaugen på kassa sløyfes.
- **Hva:** en liten versjon (7 piksler bred, 6–8 høy) av tier-ikonet til det beste funnet:

| Tier | Funn | Trofé |
|---|---|---|
| 1 | Topsoil | En jordklump med en spire |
| 2 | Pottery Shard | En potteskår |
| 3 | Old Coin | En mynt |
| 4 | Relic | Et gullsmykke med rød stein |
| 5 | Lost Scroll | En rull med skrift og segl |
| 6 | Forgotten by History | En krone som glimter med jevne mellomrom, på én av de tre spissene om gangen |

  Uten funn står kassa tom, som før.
- **Hvilket funn:** høyeste tier. Blant flere funn på samme tier vinner det nyeste (`d`), og deretter navnet. Funn fra før datoene ble lagret, regnes som eldst. Slik blir valget det samme uansett rekkefølgen på nøklene i lagringen.
- **Når:** ved oppstart, og etter hver runde som teller (daily og past digs). Kassa ligger i det statiske laget (`build()`), så den tegnes bare på nytt når tieren endres. Glimtet tegnes per bilde.
- **Museet** viser hvilket funn som står utstilt: «On display at camp: <navn>, your best find (<tier>).»
- **Lagring:** ingen ny. Alt kommer fra `dugup:museum`.

## 3. Implementation Details & Scope Boundaries
- **Endres:** `js/app.js` (`TIERS[t].mini`, minisprites i `SPR`, Scene: `trophy`, `setTrophy`, `crateX`, `crateH`, trofeet i `drawCamp` og glimtet i `draw`; GAME: `bestFind`, `applyTrophy` og linjen i museet), `index.html` (`#musTrophy`), `tools/check.mjs`, `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** lagringen, museet ellers, posene, Sound, dybder og poeng. Uten funn er scenen piksel-identisk med før.

## 4. Verification Checklist
- [x] Test: hver tier fra 1 til 6 har en minisprite som er 7 bred og bare bruker farger fra `PAL`, og en stein blir aldri et trofé.
- [x] Test: `bestFind()` gir høyeste tier, så nyeste, så navn, og `null` uten funn. Ugyldige oppføringer hoppes over.
- [x] Forstørret skisse av alle seks på kassa. Rullen ble tegnet om, fordi første versjon lignet et timeglass.
- [x] Headless Edge:
  - Alle seks trofeene i leiren på 1100 og 390 px, med hund ved siden av, og på snø (Christmas Camp) og sand (Giza).
  - Kronen glimter (7 av 30 bilder over 5 sekunder).
  - En ekte daglig runde med riktige svar bytter spiren (Topsoil) ut med potteskåren (Pottery Shard). Museet viser «On display at camp: Kofi Annan, your best find (Pottery Shard).»
  - Uten funn er scenen piksel-identisk med `main`: fem tilstander på to bredder, og 30 bilder av feiringen.
  - Ingen konsollfeil.
- [x] `npm test` grønn (49).
- [x] `06-progress-tracker.md` oppdatert.
