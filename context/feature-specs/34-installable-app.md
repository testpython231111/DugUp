# Feature Spec 34: Installerbar app

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om en installerbar app)._

## 1. Goal
Dug Up kan legges på hjemskjermen og startes som en app, også uten nett. Det passer et spill man åpner hver dag. **Ikke med:** varsler (de krever en server), app-butikker og bakgrunnssynkronisering.

## 2. Design & Architecture Decisions
- **`manifest.webmanifest`:**
  - navn og kortnavn
  - `start_url` og `scope` er `./`
  - `standalone`, stående format og spillets mørkebrune farge
  - ikoner på 192 og 512, der 512 også er `maskable`
- **Ikonene** er hodet fra `apple-touch-icon.png`. Det er skalert med hele tall (1× og 2×) og midtstilt på sin egen bakgrunnsfarge, så det holder seg skarpt, og hodet er innenfor den trygge sonen for maskable ikoner.
- **`sw.js`:**
  - Henter alltid fra nettet først.
  - Den som er på nett, får hver deploy med en gang, som uten service worker. Cachen brukes bare når nettet svikter.
  - Bare spillets egne filer caches (14 filer, også `summaries.js`).
  - Vercel Analytics (`/_vercel/`) og andre nettsteder røres ikke.
  - En fil som ikke lar seg laste, hoppes over, så installasjonen aldri stopper.
  - `CACHE` byttes (`dugup-v2` …) når fillisten endres.
- **Registrering:** `app.js` legger til lenken til manifestet og registrerer `sw.js`, men bare over http(s). Over `file://` kan ingen av delene lastes, og konsollen holder seg ren.
- **Installering:**
  - Når nettleseren tilbyr installering (Chrome, Edge, Android), vises lenken «Install Dug Up on this device ›» i leiren.
  - På iPhone gjør man det med Del → Legg til på Hjem-skjerm. `apple-mobile-web-app-*` gir riktig navn og statuslinje.
- **Lagring:** ingen ny. `localStorage` er det samme i appen og i nettleseren på samme domene.

## 3. Implementation Details & Scope Boundaries
- **Nye filer:** `manifest.webmanifest`, `sw.js`, `icon-192.png` og `icon-512.png`. Ingen av dem står i `.vercelignore`.
- **Endres:**
  - `index.html`: meta-tagger og knappen
  - `js/app.js`: registreringen og installeringen
  - `tools/check.mjs` og dokumentasjonen
- **Endres ikke:** spillet. Testen som sier at spillet aldri kaller `fetch`, gjelder fortsatt sidens scripts. `sw.js` henter bare spillets egne filer.

## 4. Verification Checklist
- [x] Test:
  - manifestet har riktige felt, og ikonene har størrelsene det sier
  - hver fil `sw.js` cacher, finnes
  - alle scriptene på siden caches
  - `sw.js` lar andre nettsteder og `/_vercel/` være
  - ingen av de nye filene står i `.vercelignore`
- [x] Headless Edge over `http://localhost`:
  - manifestet leses uten feil
  - service workeren blir aktiv og tar over siden
  - 14 filer caches
  - med serveren slått av starter spillet (150 prompts, oppsummeringer og font), og en daglig dig kan startes
  - nettleseren tilbyr installering
- [x] `npm test` grønn (55).
- [ ] Ikke verifisert: installering på en ekte iPhone og Android, og på dugup.eu.
