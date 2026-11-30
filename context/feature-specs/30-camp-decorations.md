# Feature Spec 30: Pynt i leiren

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om pynt i leiren)._

## 1. Goal
Merkene fra Spec 29 skal gi noe å se i spillet. Pynt i leiren låses opp av antall merker og velges i Wardrobe, som alt annet med mål. **Ikke med:** flere ting pyntet på én gang, og pynt som endrer spillet.

## 2. Design & Architecture Decisions
- **Fire valg** i `DECOS`, med en ny fane «Camp» i Wardrobe:

| Pynt | Mål |
|---|---|
| Plain Camp | ingen, og standard |
| Bunting | 3 merker |
| Paper Lanterns | 6 merker |
| Campfire | 9 merker |

- **Snorflagg og lykter:** to bardunsnorer fra teltstangen, under flagget, ned til plugger på hver side av teltet. Snorene ligger utenfor teltduken, og den høyre slutter før kassa (`tx + 20`). Flaggene er i fire farger. Lyktene er røde og gløder når det er mørkt (`PH.lights`).
- **Bål:** steiner og to kryssede vedkubber tar den første plassen til venstre for teltet, før rekvisittene til dig site-en. Er det ikke plass der, flyttes bålet til høyre for skiltet. En rekvisitt som da ikke får plass, utelates.
  - Flammene har to bilder og tegnes hvert bilde (`drawFire`), med en gnist i ny og ne.
  - Om natten lyser bålet opp rundt seg.
- **Tegning:** snorer, flagg, lykter og ved ligger i det statiske laget (`drawCamp`). Flammer og lys tegnes hvert bilde (`drawDecoLive`).
- **Forhåndsvisning:** kortene i Wardrobe viser teltet på dagens dig site med pynten. Bildet er skåret ut av en forhåndsvisning av plassen (`previewDeco`). Kortene for dig sites viser også pynten som er valgt.
- **Lagring:** `dugup:deco`, med i backup som en valgt id. En ukjent eller låst id gir `none`.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `DECOS`, `KINDS.deco`, `applyDeco`, backup, og Scene (`deco`, `drawCamp`, `drawFire`, `drawDecoLive`, `setDeco`, `previewDeco`, `previewSite`)
  - `index.html`: fanen og panelet
  - `css/style.css`: `.deco-pic`
  - `tools/check.mjs` og dokumentasjonen
- **Endres ikke:** uten pynt er scenen piksel-identisk med før.

## 4. Verification Checklist
- [x] Test: unike id-er, «Plain Camp» først og gratis, at målene er merker og kan nås, at låste valg faller tilbake, og at valget er med i backup.
- [x] Headless Edge: all pynt på Meadow og Giza, dag og natt, på 390 og 1100 px. Snorene dekker verken kassa eller trofeet.
- [x] Headless Edge: Camp-fanen i Wardrobe på 390 px.
- [x] Uten pynt er scenen piksel-identisk med `main` (5 tilstander på 2 bredder). Ingen konsollfeil.
- [x] `npm test` grønn (52).
