# Feature Spec 24: Kjæledyr

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om kjæledyr ved teltet)._

## 1. Goal
Et kjæledyr som holder figuren med selskap i leiren og hopper når den finner noe. Det låses opp med mål og velges i Wardrobe under en egen fane. **Ikke med:** lyd for kjæledyret, kjæledyr nede i sjakten, og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **Kjæledyrene** (`PETS`, ren data: to rammer med tekst-rader og egen palett, omriss `o` fra `PAL`):

| Id | Navn | Mål | Utseende |
|---|---|---|---|
| `none` | No pet | ingen (standard) | Ingenting i scenen. I Wardrobe vises en tom matskål |
| `dog` | Dog | 15 digs | Brun hund med mørkt øre, hvitt bryst og hale som logrer |
| `cat` | Temple Cat | 25 funn i museet | Svart katt med grønne øyne og gullhalsbånd, som i Egypt |
| `raven` | Raven | streak på 10 dager | Ravn med grått nebb som rusker i fjærene («One of Odin's two ravens») |
| `dino` | Baby Dino | 3 funn som er «Forgotten by History» | Liten grønn dinosaur med lys mage |

- **Plass:** kjæledyret sitter til høyre for kassa, med nesen mot figuren, når figuren står på bakken. Under graving går det til kanten av sjakten (foran kassa) og ser ned. Det går dit med to rammer og snur seg i den retningen det går. Det tegnes over bakken og forsvinner ut av bildet når kameraet følger figuren ned.
- **Animasjon:** logrer eller rusker i korte støt. Ved funn hopper det (1 hopp for tier 1–2, 2 for tier 3–4, 3 for tier 5–6), og fra tier 4 stiger et lite hjerte opp. Ved stein skjer ingenting.
- **Felles mekanikk:** ny oppføring i `KINDS` (`dugup:pet`, standard `none`). `currentOf('pet')` gir `none` for et kjæledyr som ikke er låst opp. Resultatboksen og fanen i Wardrobe kommer fra Spec 23.
- **Lagring:** ny nøkkel `dugup:pet` (id). Den er med i backup (`BACKUP_KEY`, `BACKUP_IDS`).

## 3. Implementation Details & Scope Boundaries
- **Endres:** `js/app.js` (`PETS`, Scene: `setPet`, `previewPet`, `updatePet`, `drawPet`, `petHop`, partikkelen `heart`, `previewSite` med kjæledyr; GAME: `KINDS.pet`, `applyPet`, backup), `index.html` (fanen Pets), `css/style.css` (`.pet-pic`), `tools/check.mjs`, `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** posene, Sound, dybder og poeng. Uten kjæledyr er scenen piksel-identisk med før.

## 4. Verification Checklist
- [x] Test: unike id-er, `none` først uten mål og uten rammer, to rammer like store for hvert dyr, og bare tegn fra egen palett.
- [x] Test: `currentOf('pet')` gir `none` for et kjæledyr som ikke er låst opp, og backup tar med `dugup:pet`.
- [x] Forstørret tegning av alle kjæledyr i begge rammer. Ravnen fikk et hvitt glimt i øyet i stedet for gult, og den andre rammen rusker i fjærene.
- [x] Headless Edge: hvert kjæledyr i leiren, på vei til sjakten (snudd mot venstre), ved kanten under graving og når det hopper ved et funn (med hjerte fra tier 4). Uten kjæledyr er scenen piksel-identisk med `main` i fem tilstander på to bredder. Wardrobe har fanen Pets, med valgt kjæledyr også i forhåndsvisningen av plassene. Ingen konsollfeil.
- [x] `npm test` grønn (45).
- [x] `06-progress-tracker.md` oppdatert.
