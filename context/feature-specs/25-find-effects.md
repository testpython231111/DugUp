# Feature Spec 25: Funn-effekter

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om funn-effekter)._

## 1. Goal
Valgfrie effekter når man graver opp noe sjeldent. De låses opp med mål og velges i Wardrobe under en egen fane. Konfetti er standard og helt uendret. **Ikke med:** lyd for effektene, effekter på stein eller vanlige funn (tier 1–3), og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **Effektene** (`EFFECTS`, ren data: navn, mål og et ikon med egen palett; selve effekten er kode i Scene):

| Id | Navn | Mål | Hva skjer |
|---|---|---|---|
| `confetti` | Confetti | ingen (standard) | Som før: konfetti bare ved «Forgotten by History» (tier 6) |
| `fireworks` | Fireworks | 20 digs | Raketter med gnisthale som smeller i to ringer av gnister |
| `goldrain` | Gold Rain | 75 funn i museet | Mynter som snurrer, faller fra toppen av bildet, lander på bakken (eller bunnen av sjakten) og blinker bort |
| `lightning` | Lightning | streak på 21 dager | Himmelen mørkner et øyeblikk, og lyn med en gren slår ned i funnet med gnister, blink og risting |

- **Når:** de nye effektene spilles fra tier 4 (Relic) og vokser med tieren:

| Tier | Raketter | Mynter | Lyn |
|---|---|---|---|
| 4 | 1 | 10 | 1 |
| 5 | 2 | 20 | 2 |
| 6 | 4 | 40 | 3 |

  På tier 6 erstatter de konfettien. Blinket og ristingen ved tier 5–6 er som før.
- **Plass:** effektene regner høyden ut fra der kameraet stopper (`camTarget`), så de får plass også på lave skjermer der scenen er 64 piksler høy. I sjakten holder raketter og mynter seg mellom veggene.
- **Prøv den:** når man velger en effekt i Wardrobe, eller trykker «Try it out» i resultatboksen, holder figuren opp et funn på tier 6 og effekten spilles med en gang.
- **Felles mekanikk:** ny oppføring i `KINDS` (`dugup:fx`, standard `confetti`). `currentOf('fx')` gir `confetti` for en effekt som ikke er låst opp.
- **Lagring:** ny nøkkel `dugup:fx` (id). Den er med i backup (`BACKUP_KEY`, `BACKUP_IDS`).

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`:
    - `EFFECTS`.
    - Scene: `effect`, `setEffect`, `previewEffect` og `effectFX`. Partiklene `rocket`, `ember`, `pop`, `coin` og `bolt`, `wait` for partikler som venter på tur, og den mørke himmelen `gloomA`.
    - GAME: `KINDS.fx`, `applyEffect` og backup.
  - `index.html`: fanen Effects.
  - `css/style.css`: `.fx-pic`.
  - `tools/check.mjs`, `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** konfettien, posene, Sound, dybder og poeng. Med konfetti er feiringen piksel-identisk med før.

## 4. Verification Checklist
- [x] Test: unike id-er, `confetti` først uten mål, mål med tekst, og ikon bare med tegn fra egen palett.
- [x] Test: `currentOf('fx')` gir `confetti` for en effekt som ikke er låst opp, `unlockedKeys` har `fx:fireworks` ved 20 digs, og backup tar med `dugup:fx`.
- [x] Forstørret tegning av ikonene.
- [x] Headless Edge, effektene:
  - Hver effekt er filmet i seks bilder, i leiren og i sjakten, på vanlig og lav skjerm.
  - Første versjon av fyrverkeriet var for svakt. Det fikk haler, to ringer og en høyde etter kameraet. Lynet fikk en gren, gnister og en mørk himmel.
- [x] Headless Edge, piksel-identitet med `main` når konfetti er valgt:
  - 30 bilder av feiringen: tier 6, 5 og 4 i leiren, og et funn i sjakten.
  - De vanlige scenene i fem tilstander på to bredder.
- [x] Headless Edge, Wardrobe og opplåsing:
  - Et valg i Wardrobe spiller effekten.
  - En ekte daglig runde til 20 digs gir «New effect unlocked: Fireworks!», og «Try it out» åpner fanen Effects.
  - De fem fanene brytes til to rader på mobil (390 px).
  - Ingen konsollfeil.
- [x] `npm test` grønn (47).
- [x] `06-progress-tracker.md` oppdatert.
