# Feature Spec 35: Påske og kinesisk nyttår

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om flere sesonger i samme stil som julen)._

## 1. Goal
To nye dig sites for høytider, som Christmas Camp: Easter Meadow og Lantern Festival. Begge er åpne hele året. Spillere som ikke har valgt plass selv, får dem automatisk i noen dager. **Ikke med:** egne outfits for høytidene, og endringer i spillet.

## 2. Design & Architecture Decisions
- **Easter Meadow** (`easter`):
  - pastellgrønne åser og hvite blomstrende trær
  - et rosa stripete telt og pastellblomster
  - rekvisitter: en kanin og en kurv med tre malte egg
  - Kaninen er 7 piksler bred, så den får plass ved teltet også på mobil.
- **Lantern Festival** (`lunar`):
  - plommetrær med rosa blomster, og blader som drysser
  - en pagode i horisonten (`far`) og et rødt telt med gult flagg
  - rekvisitter: en rød lykt på en stolpe og en streng med kinaputter på en bambusstang
- **Standard plass** (`defaultSite`), bare når spilleren ikke har valgt selv:
  - Desember gir `yule`, som før.
  - Fra palmesøndag til andre påskedag gir `easter`. Påskedagen regnes ut med den gregorianske påskeformelen (`easterDate`).
  - Fra kinesisk nyttårsdag til lyktefestivalen (15 dager) gir `lunar`. Datoene står i en tabell for 2027–2036 (`LUNAR_NY`). Etter det er det bare Meadow, til tabellen utvides.
  - Ellers gir den `meadow`.
- **Lagring:** ingen ny. Valget lagres i `dugup:site`, som før.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: to nye oppføringer i `SITES`, og `LUNAR_NY`, `easterDate` og `defaultSite`
  - `tools/check.mjs` og dokumentasjonen
- **Endres ikke:** Scene-koden. Alt er data i det formatet Spec 21 og 27 bruker.

## 4. Verification Checklist
- [x] Test: begge finnes og bruker bare sine egne paletter. Dette er den gamle testen for dig sites.
- [x] Test:
  - påskedagen for ni år stemmer med publiserte tabeller
  - perioden starter på palmesøndag og slutter på andre påskedag
  - lyktefestivalen dekker 6.–20. februar 2027 og en nyttårsdag i januar
  - etter tabellen blir det Meadow
  - desember er fortsatt `yule`
- [x] Headless Edge: begge på dag, natt og skumring, på 1100 og 390 px. Kaninen er sett forstørret på mobil.
- [x] Ingen konsollfeil. `npm test` grønn (56).
