# Feature Spec 23: Verktøy

_Status: eier ba om det 2026-11-30 («Ja fiks alt», svar på forslaget om spade-skins)._

## 1. Goal
Spilleren kan grave med andre verktøy enn spaden. De låses opp med mål, som figurene, og velges i Wardrobe. Wardrobe får faner, fordi den nå har tre seksjoner og får to til i Spec 24 og 25. **Ikke med:** endringer i animasjonen (posene), lyden, dybden eller spillreglene.

## 2. Design & Architecture Decisions
- **Verktøyene** (`TOOLS`, ren data ved siden av `SKINS`):

| Id | Navn | Mål | Utseende |
|---|---|---|---|
| `spade` | Spade | ingen (standard) | Dagens spade, piksel for piksel |
| `trowel` | Trowel | 5 digs | Kort trehåndtak og et spisst, rombeformet blad |
| `pickaxe` | Pickaxe | 300 m på én runde | Langt skaft og et buet hode på tvers |
| `antler` | Antler Pick | 470 m på én runde (steinalderen) | Et hjortegevir med to takker, som gruvearbeiderne i yngre steinalder brukte |
| `hammer` | Mjölnir | 3 perfekte digs | Kort, omviklet skaft og et stort hode. Små blå gnister ved hvert slag |
| `excalibur` | Excalibur | 5 funn som er «Forgotten by History» i museet | Sverd med gullhjalt og blått grep, og et glimt i bladet nå og da |

- **Ny måltype `legend`:** antall funn i museet med tier 6. Telles fra `dugup:museum`, så det trenger ingen ny lagring.
- **Tegning:** verktøyet tegnes langs skaftet, som spaden i dag, slik at det følger alle poser. `s` er avstand fra grepet og `k` er sideveis. Spaden har samme kode som før, så scenen er uendret for den som ikke bytter verktøy. Metall tar fargene fra figuren når den har egne (Golden Digger gir gyllent metall), men geviret er bein og beholder sin farge.
- **Felles for ting med mål** (`KINDS`): figurer og verktøy (og kjæledyr og effekter i Spec 24–25) har en liste, en lagringsnøkkel og en standard. `currentOf(kind)` gir standarden hvis lagret id er ukjent eller ikke låst opp (invariant 5). `unlockedKeys()` gir `kind:id` for alt som er låst opp.
- **Låst opp på resultatskjermen:** boksen viser alt nytt, ikke bare figurer: «New tool unlocked: Pickaxe!». Er det flere slag på én gang, står slaget i parentes: «Unlocked: Miner (outfit), Trowel (tool)!». Knappen tar på den første og åpner riktig fane.
- **Faner i Wardrobe:** Sites, Outfits, Tools (og senere Pets og Effects). Første gang vises Sites, som før. Valgt fane huskes mens siden er åpen. Fanene er knapper med `role="tab"` og `aria-selected`.
- **Lagring:** ny nøkkel `dugup:tool` (id). Den er med i backup, og annet enn en streng droppes (`BACKUP_IDS`).
- **Hodet over bakken:** når figuren står stille, står verktøyet med spissen 3 piksler ned i bakken, og det som er under bakken, klippes bort. Verktøy med et hode på tvers løftes derfor langs skaftet (`TOOL_LIFT`: murerskje 2, hakke 4, gevir 1, hammer 4), så hodet hviler på bakken. Hendene sitter fortsatt på skaftet.

## 3. Implementation Details & Scope Boundaries
- **Endres:** `js/app.js` (`TOOLS`, `REQ_TEXT`, `progress`, `KINDS`, Scene: `drawTool`, `setTool`, `previewTool`, `preview`/`previewSite` med verktøy, GAME: Wardrobe med faner, resultatboksen, backup), `index.html` (faner og seksjon), `css/style.css` (faner og verktøykort), `tools/check.mjs`, `README.md`, `02-architecture.md` og `06-progress-tracker.md`.
- **Endres ikke:** posene (`RAW`), `SHOVEL`, Sound, `SKINS`, `SITES`, dybder og poeng.

## 4. Verification Checklist
- [x] Test: unike id-er, `spade` først uten mål, kjente måltyper og en dybde som er mulig å nå.
- [x] Test: `legend` teller bare funn med tier 6, og `currentOf('tool')` gir `spade` for et verktøy som ikke er låst opp.
- [x] Test: backup tar med `dugup:tool`, og annet enn en streng droppes.
- [x] Forstørret tegning av alle verktøy i seks poser (idle, windup, strike, scoop, toss, holdup), også med Golden Digger. Første utkast hadde hodet på hakken, murerskjeen og hammeren under bakken når figuren sto stille, så de så ut som stokker. Nå løftes de langs skaftet (`TOOL_LIFT`), slik at hodet hviler på bakken. Sverdet står i jorda.
- [x] Headless Edge: scenen med spaden er piksel-identisk med `main` (dag, natt og daggry på bakken, skumring på 250 m og dag på 600 m, på 1100 og 390 px). Sammenligningen ble sjekket mot en endring den skulle fange (et annet verktøy gir avvik). Hvert verktøy graver et funn og en stein uten konsollfeil. En ekte daglig runde med 4 digs fra før gir «New tool unlocked: Trowel!», og knappen åpner fanen Tools med Trowel valgt. 1. desember gir samme runde «Unlocked: Father Christmas (outfit), Trowel (tool)!».
- [x] `npm test` grønn (43).
- [x] `06-progress-tracker.md` oppdatert.
