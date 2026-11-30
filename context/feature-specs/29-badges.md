# Feature Spec 29: Merker

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om merker)._

## 1. Goal
Merker gir en grunn til å komme tilbake: små mål som «7 dager på rad» eller «finn noe av hver sjeldenhet», samlet på en egen skjerm. Alt regnes ut fra det som allerede er lagret, så gamle spillere får merkene de har gjort seg fortjent til med en gang. **Ikke med:** belønninger for merkene (det kommer i Spec 30), deling av merker og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **16 merker** i `BADGES`, hver med navn, beskrivelse, mål (`req`, samme form som outfits), metall (bronse, sølv eller gull) og et emblem fra `SPR`:

| Merke | Mål | Metall |
|---|---|---|
| First Dig | 1 dig | bronse |
| Regular | 10 digs | bronse |
| Veteran | 50 digs | sølv |
| Centurion | 100 digs | gull |
| Seven Days | streak på 7 | bronse |
| Thirty Days | streak på 30 | gull |
| Deep Digger | 400 m i én dig | sølv |
| Fossil Hunter | 580 m i én dig | gull |
| Flawless | én perfekt dig | sølv |
| Collector | 50 funn i museet | bronse |
| Curator | 250 funn i museet | gull |
| Full Set | ett funn av hver sjeldenhet (6) | sølv |
| Legend Hunter | 10 funn som er «Forgotten by History» | gull |
| Polymath | funn i 10 kategorier | sølv |
| Kilometre Down | 1000 m til sammen | bronse |
| Ten Kilometres | 10 000 m til sammen | gull |

- **Nye måltyper:**
  - `total`: summen av dybden i alle lagrede digs (`dugup:daily:*`). Practice lagres ikke og teller ikke.
  - `tiers`: hvor mange av de seks sjeldenhetene som finnes i museet.
  - `cats`: hvor mange kategorier funnene i museet kommer fra.
  - `badges`: hvor mange merker spilleren har. Det er til Spec 30, og ingen merker bruker den selv, så det blir ingen sirkel.
- **Bildet:** en medalje på 16×21 piksler med bånd, tegnet i koden (`medalCanvas`), med emblemet midt på. Låste merker mørkes på samme måte som låste kort i Wardrobe.
- **Skjermen «Badges»:** en ny knapp i leiren. Den viser «N of 16 badges earned.» og et kort per merke: medaljen, navnet, beskrivelsen når merket er tatt, og målet med en framdriftslinje når det ikke er tatt.
- **Resultatboksen:** et nytt merke vises der som «Badge earned: Regular!» med en lenke til skjermen. Det står sammen med nye outfits, verktøy og så videre. `unlockedKeys()` gir `badge:<id>` for merkene som er tatt.
- **Lagring:** ingen ny. Alt regnes ut fra `dugup:stats`, `dugup:museum` og `dugup:daily:*`.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `BADGES`, `MEDAL`, `REQ_TEXT`, `progress`, `goalHave`, `unlockedKeys`, `medalCanvas`, `openBadges` og resultatboksen
  - `index.html`: knappen og skjermen
  - `css/style.css`: medaljen
  - `tools/check.mjs`, `README.md`, `02-architecture.md` og `06-progress-tracker.md`
- **Endres ikke:** lagringen, scenen og poengene.

## 4. Verification Checklist
- [x] Test: unike id-er, mål som spillet kjenner, at ingen merker bruker `badges`, og emblemer som får plass i medaljen.
- [x] Test: `total`, `tiers` og `cats` regnes riktig, og practice teller ikke.
- [x] Headless Edge: skjermen på 390 og 1100 px, med noen merker tatt og noen låst.
- [x] Headless Edge: en ekte daglig runde gir «First Dig» i resultatboksen, og lenken åpner skjermen.
- [x] Ingen konsollfeil, og scenen er uendret.
- [x] `npm test` grønn.
