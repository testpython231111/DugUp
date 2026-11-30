# Feature Spec 27: Seks nye dig sites

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om flere dig sites)._

## 1. Goal
Seks nye temaer for scenen over bakken, i tillegg til de fem fra Spec 21. Alle er åpne fra start, som de andre. **Ikke med:** mål eller opplåsing for plassene, endringer under bakken (utenom sandjord i Atlantis), lyd og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **Plassene:**

| Id | Navn | Landskap og landemerke | Tre | Rekvisitter | Annet |
|---|---|---|---|---|---|
| `maya` | Maya Jungle | Jungelåser og et trappetempel med helligdom og mose | `kapok` | Stela og malt krukke | Røde fugler (araer) |
| `henge` | Stonehenge | Grønne sletter og steinsirkelen med trilitter | `oak` | Sau og stående stein | Regn og grå himmel |
| `wall` | Great Wall | Grønne åsrygger der muren følger ryggen, med vakttårn på hver topp | `pine` | Steinløve og rød lykt | |
| `forum` | Roman Forum | Romerske åser, et tempel med søyler og en triumfbue | `cypress` | Knekt søyle og byste | |
| `haunted` | Haunted Hill | Mørke, lilla åser og et skjevt hus med lys i vinduene | `bare` | Gravstein, gresskarlykt og kors | Løv som faller, flaggermus og lilla himmel |
| `atlantis` | Atlantis | Hav, sunkne søyler og en strand | `palm` | Anker og amfora | Måker og sandjord |

- **Nye byggeklosser** (alt annet er som i Spec 21):
  - **Landemerker i horisonten** (`far`, med egen palett `fpal`): sprites som står på det fjerne landet midt under seg, uten mørke omriss, så de ser fjerne ut. Faller landet bort under et landemerke, får det en haug i landets farge. `x` er avstanden fra midten av scenen, fordi leiren (telt, kasse, figur og skilt) er lagt ut fra midten. Slik står landemerket likt på mobil og desktop. De fleste står i luken mellom figuren og skiltet. Steinsirkelen står over teltet, og triumfbuen også.
  - **Landskapet `ridges`:** åsrygger med skygge på skråningene som vender mot høyre. Skyggen leses fra den jevne kurven, slik at slake skråninger ikke får striper. Muren er to rader på ryggen med murtinder, og et vakttårn med vindu står på hver topp.
  - **Landskapet `sea`:** hav opp til en lav horisont, med glimt, og en strand foran.
  - **`TREES`:** nye trær som sprites med fargene fra `treeCols` (`kapok`, `oak`, `cypress` og `bare`).
  - **Nedbør:** `rain` (raskt, skrått regn) og `leaves` (løv i fire høstfarger som driver sakte).
  - **`tint`:** en fargetone over himmelen, solen og skyene (grått vær, lilla dysterhet). Månen og stjernene får ikke tonen.
  - **`bats`:** flaggermus flyr på alle tider av døgnet, raskere og med kropp.
- **Ytelse:** med 11 plasser bygget Wardrobe hele verdenen 11 ganger og brukte rundt 100 ms på å åpne. Forhåndsvisningene viser bare himmelen og leiren, så `build(true)` fyller jorda bare like under gresset. Det gir rundt 34 ms, og skjermbildet er byte-identisk med før.
- **Lagring:** ingen ny. Valget ligger i `dugup:site`, som før.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`:
    - Seks nye plasser i `SITES`, og `TREES`.
    - Scene:
      - `farTop`, `farLayer`, `ridge`/`ridgeH` og `towers` i `backdrop`.
      - Trær fra `TREES` i `drawTree`.
      - `rain` og `leaves` i `initFall` og `drawFall`.
      - `tint` på himmelen, solen og skyene, og flaggermus i `drawSky`.
      - `build(shallow)`.
    - Testhooken får `TREES`.
  - `tools/check.mjs`: testen for plasser er utvidet med nye landskap, trær, nedbør, `tint`, landemerker og trefarger.
  - `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** de fem gamle plassene, som er piksel-identiske med `main`. Heller ikke posene, Sound, dybder eller poeng.

## 4. Verification Checklist
- [x] Test: alle elleve plasser har gyldige farger. Landemerker og rekvisitter bruker bare egen palett. Trærne bruker bare farger plassen gir dem. `ridges` har mur, og `sea` har vann.
- [x] Forstørret skisse av alle landemerker, rekvisitter og trær. Gravsteinen så ut som et ansikt og fikk et kors og en tekstlinje i stedet.
- [x] Headless Edge, de nye plassene:
  - Alle seks på dag og natt (1100 px), forstørret på 1100 og 390 px, og med graving i daggry og skumring.
  - Tre ting ble rettet etter første runde:
    - Steinsirkelen var skjult av figuren og skiltet og ble flyttet over teltet.
    - Søylene i Atlantis var for tynne og ble en søylegang.
    - Åsryggene hadde striper.
- [x] Headless Edge, piksel-identitet med `main`:
  - Meadow, Christmas Camp, Viking Fjord, Giza og Cherry Blossom i fem tilstander på to bredder.
  - 30 bilder av feiringen.
- [x] Headless Edge, Wardrobe:
  - 11 kort på desktop og mobil, og valget flytter leiren og lagres.
  - Wardrobe åpner på 34 ms (før 99–110 ms).
  - Ingen konsollfeil.
- [x] `npm test` grønn (49).
- [x] `06-progress-tracker.md` oppdatert.
