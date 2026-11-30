# 02 — Architecture Context

## Tech Stack & roller
| Verktøy | Rolle | Ikke bruk til |
|---|---|---|
| Vanilla HTML/CSS/JS (ES2017+, `'use strict'` IIFE) | Hele appen | — Ikke innfør rammeverk eller npm-avhengigheter i runtime |
| `<canvas>` | All pikselgrafikk (scene, sprites, tekst-font `FONT`) | Ikke bruk bildefiler — sprites er definert som tekst-rader i `SPR` |
| Web Audio API | All lyd, syntetisert i `Sound` | Ikke legg til lydfiler |
| `localStorage` via `store.get/set` | All persistens | Aldri kall `localStorage` direkte — bruk `store` (har try/catch) |
| Wikipedia API (pageviews, extracts) | Kun `tools/rarity.mjs` og `tools/summaries.mjs`, månedlig (Spec 05, 06) | Spillet selv kaller ingen eksterne API-er (`npm test` sjekker at ingen script bruker `fetch`) |
| Vercel (statisk hosting + Web Analytics) | Deploy ved push til `main` | Ingen serverless functions |
| `fonts/` (Pixelify Sans, woff2 på eget domene, OFL i `fonts/OFL.txt`) + innebygd `DugUp Digits` (base64 woff2) | Typografi | Ikke hent fonter fra Google eller andre tredjeparter (Spec 15) |

## Filstruktur (etter Spec 09)
Ingen byggesteg: vanlige `<link>`/`<script src>` med relative stier, så `index.html` fungerer både på Vercel og åpnet direkte (`file://`). Klassiske scripts (ikke ES-moduler); de deler globalt scope, så `PROMPT_DATA`/`ROTATION`, `RARITY` og `SUMMARIES` fra data-filene er synlige for appen. Rekkefølge nederst i `index.html`: `prompts.js`, `rarity.js`, `app.js`, og til slutt `summaries.js` (`async`).

| Fil | Innhold |
|---|---|
| `index.html` (~160 linjer) | `<head>` (Vercel Analytics), HTML: header, `#scene`, ni `<section class="screen">`, footer, og script-taggene nederst i `<body>` |
| `css/style.css` | `@font-face` (`DugUp Digits` som base64, `Pixelify Sans` fra `fonts/`), all CSS (`:root`-tokens øverst) |
| `favicon.png`, `apple-touch-icon.png`, `og.png` | Fanen, hjemskjermen og forhåndsvisning av lenker (1200×630). Laget av logo-hodet og scenen (Spec 18). |
| `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` | Installerbar app (Spec 34). `app.js` legger til manifestet og registrerer `sw.js` bare over http(s). `sw.js` henter alltid fra nettet først og bruker cachen (`CACHE`, nå `dugup-v1`) bare når nettet svikter. Den cacher bare spillets egne filer (`CORE`) og rører aldri `/_vercel/`. Bytt navn på `CACHE` når fillisten endres. Ikonene er `apple-touch-icon.png` skalert med hele tall. |
| `fonts/` | `pixelify-sans-latin.woff2` og `-latin-ext.woff2` (variable, 400–700) og `OFL.txt` (Spec 15). |
| `.vercelignore` | Holder `context/`, `tools/`, `.github/`, `CLAUDE.md`, `README.md` og `package.json` utenfor dugup.eu (Spec 15). Bare spillet publiseres. |
| `.gitattributes` | LF overalt, også i Windows-arbeidskopier (Spec 15). |
| `js/data/prompts.js` (~560 KB, ~210 KB gzip) | **`PROMPT_DATA`** — 150 prompts, ~11 000 svar — etterfulgt av **`ROTATION`** (frosne sesonger med prompt-id-er). Lastes **før** `app.js`. `tools/check.mjs --freeze-until` og `--add-prompt` skriver hit. |
| `js/data/rarity.js` (~310 KB, ~130 KB gzip) | **`RARITY`** — tier og 60-dagers sidevisninger per `prompt-id` + `display`. **Generert** av `tools/rarity.mjs`; rediger aldri for hånd. Lastes etter `prompts.js`, før `app.js`. |
| `js/data/summaries.js` (~990 KB, ~330 KB gzip) | **`SUMMARIES`** — 1–2 setninger fra Wikipedia (CC BY-SA) per svar med tier ≥ 4, nøkkel `prompt-id` + `display`. **Generert** av `tools/summaries.mjs`. Lastes `async` etter `app.js`; appen leser den først ved reveal (`summaryFor`), og uten den vises ingen oppsummering (Spec 06). |
| `tools/check.mjs` | `npm test` (data, matching, rotasjon, rarity, summaries) og rotasjonskommandoene `--add-prompt`, `--freeze-until`, `--freeze-season`, `--write-snapshot`. |
| `tools/load-game.mjs` | Laster `index.html` og script-filene i `node:vm` med en DOM-stub. Brukes av de andre verktøyene. |
| `tools/suggest-answers.mjs` | Foreslår nye svar og aliaser fra Wikipedia-kategorier, -lister og -redirects (Spec 10), og herskere fra Wikidata (P39, `wikidata` i `SOURCES`, Spec 17) med Wikipedia-listen som kontroll. Skriver `tools/suggestions/<id>.txt` (ignoreres av git), som eier går gjennom. `--apply <id>` legger de godkjente linjene inn i `prompts.js`, men bare hvis hvert nytt navn leder til sitt eget svar. Kildene per prompt står i `SOURCES` i scriptet. `--all --aliases-only` (Spec 11) gir bare aliaser for alle prompts. Et alias må være samme type ting som svaret (familier av ord i `KINDS`), og redirects til en seksjon eller som Wikipedia merker som delemne, droppes. Et svar som bare er en del av artikkelen sin («Palace of Knossos» → Knossos), får ingen aliaser, og ett generisk ord («The Empire») avvises. |
| `tools/alias-rejects.json` | Aliaser eier har avvist, per prompt (Spec 11). `suggest-answers.mjs` foreslår dem aldri igjen. Legg til når du sletter en alias-linje i en forslagsfil. |
| `tools/match-bench.mjs`, `tools/match-bench-data.json` | `npm run bench`: måler matchingen mot ekte navn fra Wikipedia (Spec 09), altså falske treff blant navn som ikke er svar, og treffsikkerhet for skrivefeil og redirects. Kjøres offline mot den bufrede JSON-fila; `--fetch` henter på nytt. Kjør før og etter hver endring i matchingen. |
| `tools/rarity.mjs`, `tools/summaries.mjs` | Månedlige generatorer for `rarity.js` og `summaries.js` (se «Månedlig oppdatering»). |
| `tools/rotation-snapshot.json` | Append-only logg over låste digs (Spec 04). |
| `.github/workflows/test.yml` | GitHub Action som kjører `npm test` ved hver push og pull request og daglig kl. 05:00 UTC (Spec 08). Den blokkerer ikke Vercel-deploy, men varsler på e-post når noe er rødt. `main` har ingen branch protection: eier pusher rett dit (Spec 13). |
| `.github/workflows/monthly-data.yml` | Den 22. hver måned: `rarity.mjs`, så `summaries.mjs`, så `npm test`, og deretter en PR fra `data/monthly-ÅÅÅÅ-MM` (Spec 13). Eier merger. |
| `js/app.js` | **Appen** i én IIFE, delt i seksjoner: |
| | `CONFIG` (ROUND_SIZE, TIME_LIMIT, EPOCH, TIERS) |
| | `SMALL UTILS` (store, hashStr, mulberry32, shuffle, esc, datoer) |
| | `PIXEL ART` (PAL, SPR, sprCanvas, frames) |
| | `OUTFITS` (SKINS, palettbytter). Mål sjekkes med `progress()` (stats, museum, tier 6-funn, desember-digs), `goalHave` og `goalMet` (Spec 22). `TOOLS` (verktøy, Spec 23). `PETS` (kjæledyr: to rammer med tekst-rader og egen palett, Spec 24). `EFFECTS` (funn-effekter: navn, mål og ikon; selve effekten er kode i Scene, Spec 25). `KINDS` samler alt med mål: liste, lagringsnøkkel, standard og kortene i Wardrobe. `currentOf(kind)` faller tilbake til standarden, og `unlockedKeys()` gir `kind:id` for resultatboksen |
| | `DIG SITES` (SITES: temaer for scenen over bakken, Spec 21). Spec 27 la til landskapene `ridges` (åsrygger med Den kinesiske mur) og `sea` (hav), landemerker i horisonten som data (`far` med egen palett `fpal`, plassert ut fra midten av scenen), `TREES` (trær som sprites), nedbøren `rain` og `leaves`, `tint` (fargetone over himmel, sol og skyer) og `bats`. Wardrobe bygger forhåndsvisningene med `build(true)`, som hopper over jorda under gresset |
| | `TEXT NORMALISATION & MATCHING` (normalize, lev, buildPrompts, matchAnswer, fuzzyFind, KNOWN, pickRound, seasonOrder, generateSeason, dailyPrompts) |
| | `RARITY` (RARITY_DATA, RARITY_MONTH, applyRarity, summaryFor, updateBadge) |
| | `SOUND` |
| | `SCENE` (ERAS, PHASES, canvas-animasjon) |
| | `BADGES` (16 merker med mål, metall og emblem fra `SPR`, Spec 29) og `DECOS` (pynt i leiren, låst opp av merker, Spec 30). Måltypene `total`, `tiers`, `cats` og `badges` regnes ut i `progress()`. Ingen merker har et `badges`-mål. |
| | `GAME` (state, skjermer, runder, resultater, museum, wardrobe, archive, deling). `openBadges` og `medalCanvas` (Spec 29). `openArchive(step)` viser alle digs siden Dig #1 som en kalender, én måned om gangen (Spec 32). `openStats`, `savedDigs` og `catStats` (Spec 33). `shareCard` og `sharePicture` lager delingsbildet av scenen og deler eller lagrer det (Spec 31). `defaultSite` gir `yule` i desember, `easter` fra palmesøndag til andre påskedag (`easterDate`) og `lunar` i 15 dager fra kinesisk nyttår (`LUNAR_NY`, 2027–2036), ellers `meadow` (Spec 22, 35). `bestFind()` velger funnet som vises på kassa i leiren: høyeste tier, så nyeste, så navn. `applyTrophy()` sender tieren til `Scene.setTrophy` ved oppstart og etter hver runde (Spec 26). Minisprites for trofeet ligger i `SPR` (`soilM` … `crownM`), og `TIERS[t].mini` peker på dem |
| | `BOOT` (init + event listeners, `window.__dugup` test-hook) |

## Dataformat — `PROMPT_DATA`
```js
{id:'rome', cat:'Rulers', q:'Name a Roman emperor', hint:'...', list:`
tier|Display name|Wikipedia title (tom = display)|alias1;alias2
...`}
```
- `tier` 1 (Topsoil, vanligst) … 6 (Forgotten by History, sjeldnest). Offline-estimat; overstyres ved oppstart av `liveTier`/`views` fra `RARITY` når svaret finnes der.
- Valgfritt: `nope` (nesten-svar som skal forklares), tvetydighetskart.

## Matching — `matchAnswer` (Spec 09)
`normalize` fjerner aksenter, stoppord («the», «of», «battle», titler) og gjør tall, ordenstall og romertall til sifre. Deretter prøves stegene i rekkefølge:
1. **Eksakt** treff på visningsnavn eller alias, deretter eksakt `nope`.
2. **Kjent navn fra et annet prompt** (`KNOWN`): samme Wikipedia-artikkel godtas. Er det en annen artikkel, rettes det aldri til et svar her (Gorgias blir ikke Gordian III).
3. **Skrivefeil** (`fuzzyFind`): sifrene må være like. Antall tillatte feil styres av svarets lengde (0 for 1–3 bokstaver, 1 for 4–7, 2 for 8–11, 3 for 12+), og input på 3 bokstaver eller færre må være eksakt. Navnet må starte med samme lyd (`head`, c/k, f/ph osv. regnes likt), bortsett fra én feil i første bokstav i navn på 8+ bokstaver. Bytte av én bokstav i korte navn (≤ 7) godtas bare for nabotaster, vokaler eller lydlike bokstaver; i 4 bokstaver ikke for nabotaster. I navn med flere ord må hvert ord ligne sitt motstykke. Samme ord i en annen rekkefølge godtas. Til slutt prøves input på nytt uten feilstavede småord («Battle og Midway»).
4. **Nesten-svar** (`nope`) med én feil.
5. **Kjent navn i et lengre svar**, bare hele ord: navnet først med ekstra ord etter («Richard I of England»), et etternavn eller ett-ords-navn sist («Charles Robert Darwin», «Marcus Ulpius Trajan»), eller initialer («R. Strauss»). Ord foran et lengre navn, et ledende ordenstall eller et annet årstall enn svarets gjør det til noe annet («Muscovite Civil War», «Second Battle of …», «Battle of Lissa (1811)»). Unntaket er navngitte serier («Third Punic War» → Punic Wars).
Endres matchingen, skal `npm run bench` kjøres før og etter, og tallene skal stå i sesjonsnotatet.

## Månedlig oppdatering — `RARITY` og `SUMMARIES` (Spec 05, 06)
1. `node tools/rarity.mjs` (~6 min, ~700 forespørsler) skriver `js/data/rarity.js`. Rangering: svarene i hvert prompt sorteres etter 60-dagers sidevisninger, og kvantilene 0,12 / 0,27 / 0,47 / 0,67 / 0,85 gir tier 1–6. Har færre enn `max(3, 60 %)` av svarene visninger, får promptet ingen oppføring (offline-tier brukes).
2. **Deretter** `node tools/summaries.mjs` (~4 min, ~290 forespørsler) skriver `js/data/summaries.js` for svar med tier ≥ 4 etter den nye `RARITY`. Rekkefølgen betyr derfor noe. Teksten kuttes til 1–2 setninger (≤ 220 tegn), parenteser fjernes, og pekersider droppes. Kun tekst, aldri bilder.
3. Sjekk diffen, kjør `npm test`, og commit.

Begge scriptene sender `User-Agent: DugUpRarity/1.0 (https://dugup.eu)`, venter 200 ms mellom forespørsler, og skriver ingenting hvis mer enn 5 % av forespørslene feiler. `--dry-run` henter og rapporterer uten å skrive. Rediger aldri de genererte filene for hånd. Glemmer man en måned, blir tallene bare eldre.

## Daglig rotasjon — `ROTATION` (Spec 02, ADR-003)
- `ROTATION` er en liste med **sesonger**, hver en frossen liste med prompt-id-er. Sesongene spilles etter hverandre, 7 id-er per dig: Dig #n = posisjon `(n-1)*7 … (n-1)*7+6` i den sammenslåtte listen.
- En dig avhenger bare av id-ene **foran** seg. Å sette inn id-er etter en posisjon flytter derfor aldri en dig foran den.
- **Låste digs** (Spec 04): alle digs i `tools/rotation-snapshot.json` og alle digs til og med i dag + 14 dager. De endres aldri. Snapshoten er append-only og utvides av `--write-snapshot` og `--add-prompt`.
- Sesong 1 (seed `dugup-order-v1`) er dagens opprinnelige rekkefølge (Dig #1–#20 + starten av #21). Sesong 2–20 (`dugup-order-v2` … `v20`) er frosset 2026-11-22 og dekker til Dig #408 (ca. 3. jan 2028). En sesong varer ~20 dager.
- Når frosne sesonger er brukt opp, genererer appen neste sesong med seed `dugup-order-v<n>` over alle ikke-practice-prompts. Ingen prompt fra de to siste digsene i forrige sesong kommer i de to første i neste. En generert sesong er **ikke** stabil (endres når prompts legges til), så den skal fryses i god tid.
- Ukjente id-er og practice-id-er hoppes over i nettleseren (ingen krasj); `npm test` feiler tydelig på dem.

### Slik legger du til et nytt prompt
1. Legg prompt-objektet til i `PROMPT_DATA` (hvor som helst — rekkefølgen der påvirker ikke rotasjonen).
2. Kjør `node tools/check.mjs --add-prompt <id>`. Den setter id-en inn i **hver frosne sesong som starter etter de låste digsene**, på en fast (seedet) plass utenom de 14 første og siste plassene i sesongen. Snapshoten utvides til i dag + 14 først, og ingenting skrives hvis en låst dig ville endret seg. Rediger aldri `ROTATION` for hånd.
3. Kjør `npm test` og sjekk diffen.
4. Det nye promptet dukker opp i neste sesong som ikke har startet, altså innen ca. 2–5 uker.

### Slik fryser du lenger fram
`npm test` feiler når ingen frosset sesong starter etter de låste digsene (første gang ca. desember 2027). Kjør da `node tools/check.mjs --freeze-until <dato ca. et år fram>`, sjekk diffen og kjør `npm test` igjen. `--freeze-season` fryser bare én sesong.

## System Boundaries
- **Data** (`PROMPT_DATA`) inneholder ingen logikk.
- **Matching** (`normalize`, `matchAnswer`) er rene funksjoner uten DOM — skal forbli testbare i Node.
- **Scene** og **Sound** eksponerer kun et lite API (`Scene.setDepth/setSkin/setTool/setPet/setEffect/setTrophy/setSite/setDeco/skip/hooks`, `Sound.dig/find/click…`) og vet ingenting om spillregler.
- **GAME** er eneste lag som leser/skriver `state` og `localStorage`.

## Storage Model (`localStorage`, nøkler med prefiks `dugup:`)
| Nøkkel | Innhold |
|---|---|
| `dugup:stats` | `{streak, last, best, digs, bestStreak, maxDepth, perfect}` |
| `dugup:daily:YYYY-MM-DD` | Resultatet av digen den dagen (én nøkkel per dag) |
| `dugup:museum` | `{ "<promptId>|<display>": {t, p, q, w, a, n, d} }` |
| `dugup:skin` | Valgt outfit-id |
| `dugup:tool` | Valgt verktøy-id (Spec 23). Ukjent eller ikke låst opp gir `spade` |
| `dugup:pet` | Valgt kjæledyr-id (Spec 24). Ukjent eller ikke låst opp gir `none` |
| `dugup:fx` | Valgt funn-effekt-id (Spec 25). Ukjent eller ikke låst opp gir `confetti` |
| `dugup:site` | Valgt dig site-id (Spec 21). Ukjent eller manglende gir `defaultSite()`: `yule` i desember, `easter` rundt påske, `lunar` rundt kinesisk nyttår, ellers `meadow` (Spec 22, 35) |
| `dugup:deco` | Valgt pynt i leiren (Spec 30). Ukjent eller ikke låst opp gir `none` |
| `dugup:muted` | Bool |

Backup (Spec 16): `backupCode()` pakker alle nøklene over som `DUGUP1.` + base64-JSON, og `restoreBackup()` erstatter dem etter at `decodeBackup()` har sjekket typer og fjernet `<>"`. En ny nøkkel må legges til i `BACKUP_KEY` og valideringen, ellers blir den ikke med. Valgte id-er (`skin`, `site`, `tool`, `deco` …) står i `BACKUP_IDS` og beholdes bare som strenger.

## Invarianter (skal ALDRI brytes)
1. **Daglig rotasjon er deterministisk og stabil.** Digs leses fra de frosne sesongene i `ROTATION`, og `EPOCH` = 22. nov 2026 er Dig #1. Låste digs (snapshoten og til og med i dag + 14 dager) endres aldri. Id-er i `ROTATION` fjernes eller omdøpes aldri. Nye id-er settes kun inn etter de låste digsene, med `--add-prompt` (se «Slik legger du til et nytt prompt»). Et prompt som står i `ROTATION` kan ikke slettes fra `PROMPT_DATA`.
2. **`EPOCH`, `ROUND_SIZE` og seed-mønsteret `dugup-order-v<n>` endres aldri** etter lansering.
3. **Prompt-`id` og svar-`display` er stabile nøkler.** Museum bruker `id|display` — omdøping sletter i praksis spillernes funn. Bruk aliaser for nye stavemåter.
4. **`PRACTICE_IDS`-prompts skal aldri være i daglig rotasjon**, og practice teller aldri mot museum/outfits/streak.
5. **Eksisterende `localStorage`-format er bakoverkompatibelt.** Nye felt må ha default (se `getStats()`-mønsteret). Aldri endre betydningen av et eksisterende felt.
6. **Alt brukerinput og all data som settes inn i HTML går gjennom `esc()`.**
7. **Appen må fungere uten Wikipedia.** Spillet kaller ikke Wikipedia (kun lenker). Mangler `rarity.js` eller et svar i den, brukes offline-tier. Mangler `summaries.js` (eller er den ikke lastet ennå), vises ingen oppsummering.
8. **Ingen dato-logikk med UTC vs. lokal tid blandes ad hoc** — bruk `dateKey`, `dayNumber`, `dateKeyAgo`. Datoer i kalenderen og statistikken lages kl. 12 lokal tid.
