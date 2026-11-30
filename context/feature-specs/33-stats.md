# Feature Spec 33: Statistikk

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om statistikk med grafer)._

## 1. Goal
En skjerm som viser hvordan det går over tid: dybden dag for dag, funnene fordelt på sjeldenhet og hvilke kategorier spilleren er best i. **Ikke med:** sammenligning med andre spillere (det finnes ingen server), og eksport.

## 2. Design & Architecture Decisions
- **Ny knapp «Stats» i leiren.** Leiren har nå seks knapper i tre rader med to.
- **Tall øverst,** i seks felt:
  - digs (`stats.digs`, samme tall som i leiren)
  - meter til sammen
  - snittdybde per lagrede dig
  - dypeste dig
  - funn i museet
  - beste streak
- **Dybde de siste 30 dagene:** én søyle per dag i gull, skalert til 700 m, som er den dypeste en dig kan bli. En dag uten dig har ingen søyle og et svakt stripemønster, slik at hullene synes. Hver søyle har en tooltip som «Mon 30 Nov: 345 m», og grafen har en beskrivelse for skjermlesere.
- **Funn per sjeldenhet:** liggende søyler fra «Forgotten by History» ned til «Topsoil», med ikon, navn og antall.
- **Beste kategorier:** hvor stor andel av promptene i hver kategori spilleren fant noe på, sortert med best andel først. Med antall som tekst («17 of 19»), så tallene ikke bare vises med farge.
- **Utforming etter dataviz-reglene:**
  - Hver graf har én serie, i spillets gull med tekst i spillets blekk.
  - Det er ingen forklaring, fordi tittelen sier hva serien er.
  - Lange navn brytes til to linjer på mobil i stedet for å kuttes.
- **Data:**
  - Lagrede digs (`dugup:daily:*`). Radene har `cat` og `tier`, og rader uten kategori hoppes over.
  - Museet.
  - Practice teller ikke.
- **Lagring:** ingen ny.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `savedDigs`, `catStats` og `openStats`
  - `index.html`: knappen og skjermen
  - `css/style.css`: `.stat-tiles`, `.depth-chart`, `.hbar*`
  - `tools/check.mjs` og dokumentasjonen

## 4. Verification Checklist
- [x] Test: `catStats` teller prompts og treff, sorterer på andel og hopper over rader uten kategori.
- [x] Headless Edge: 19 digs over 25 dager på 390 og 1100 px, og en ny spiller uten noe. «Forgotten by History» brytes i stedet for å kuttes.
- [x] Ingen konsollfeil. `npm test` grønn (54).
