# Feature Spec 31: Delingsbilde

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om å dele resultatet som bilde)._

## 1. Goal
Resultatet kan deles som et bilde, ikke bare som tekst. Et bilde av figuren nede i sjakten med de sju funnene synes bedre i en chat eller på sosiale medier. **Ikke med:** opplasting til en server, og endringer i teksten som deles i dag.

## 2. Design & Architecture Decisions
- **Knappen «Share picture»** står ved siden av «Copy result» på resultatskjermen.
- **Bildet (`shareCard`):**
  - Øverst er scenen slik den er akkurat nå, høyst 172 piksler bred og midtstilt.
  - Under er en pergamentstripe med «DUG UP DIG 9» (eller «DUG UP PRACTICE») og «DUGUP.EU».
  - Nederst står de sju tier-ikonene og dybden i gull, med dobbel størrelse når det er plass.
  - Alt har en treramme og forstørres 4× uten utjevning. Det blir 720×488 på desktop og omtrent 520×488 på mobil.
  - Pikselfonten har ingen «#», fordi den ser ut som en «H» på 3×5 piksler.
- **Deling:**
  - Kan nettleseren dele filer (`navigator.canShare({files})`), åpnes delemenyen med bildet og den vanlige teksten.
  - Ellers lastes bildet ned som `dugup-<nr>.png`. Det skjer også hvis delingen feiler av andre grunner enn at spilleren avbryter.
  - PNG-en lages synkront med `toDataURL`, slik at delingen skjer i samme trykk. Safari krever det.
- **Lagring:** ingen.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `shareCard`, `sharePicture` og `lastRes` i `renderResults`
  - `index.html`: knappen
  - `tools/check.mjs` og dokumentasjonen
- **Endres ikke:** teksten som deles, scenen og lagringen.

## 4. Verification Checklist
- [x] Test: pikselfonten har alle tegnene bildet skriver.
- [x] Headless Edge: en ekte daglig runde på 390 og 1100 px, og bildet er sett på begge.
  - Uten delemeny lastes `dugup-9.png` ned.
  - Med en delemeny som tar filer, deles én PNG med teksten.
- [x] Ingen konsollfeil. `npm test` grønn (53).
- [ ] Ikke verifisert: den ekte delemenyen på iPhone og Android.
