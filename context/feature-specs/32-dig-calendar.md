# Feature Spec 32: Kalender over gamle digs

_Status: eier ba om det 2026-11-30 («ja fiks alt», svar på forslaget om en kalender over gamle gravinger)._

## 1. Goal
«Past digs» viste bare den siste uka. Nå vises alle digs siden Dig #1 i en kalender, én måned om gangen. Alle tidligere dager kan spilles. **Ikke med:** endringer i streak-reglene, og digs fram i tid.

## 2. Design & Architecture Decisions
- **Kalenderen:**
  - Sju kolonner, med mandag først.
  - Øverst står måneden, med piler fram og tilbake.
  - Pilene stopper ved november 2026 (Dig #1) og ved denne måneden.
  - Skjermen åpner alltid på denne måneden.
- **Hver dag:**
  - Dager før Dig #1 og etter i dag er grå og kan ikke trykkes.
  - En gravd dag viser dybden («345m») og åpner resultatet.
  - En dag som ikke er gravd, viser «dig» og starter en sen dig (`archive`), som før.
  - I dag er markert med gull og åpner Today's Dig.
  - Hver dag har en full beskrivelse for skjermlesere, for eksempel «Mon 30 Nov, Dig #9, 345 m».
- **Under kalenderen** står for eksempel «2 of 9 digs done in November.»
- **Regler:** sene digs teller fortsatt ikke for streaken, men de teller for museet, outfits og merker, som før.
- **Datoer:** `dateKey` og `dayNumber` på kl. 12 lokal tid (invariant 8). `dateKeyAgo` brukes ikke lenger av appen, men beholdes.
- **Lagring:** ingen ny.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `openArchive(step)`, `MONTHS` og pilene
  - `index.html`: teksten, navigasjonen og rutenettet
  - `css/style.css`: `.cal*` erstatter `.arch-list`
  - README og itch-teksten («The last week of digs stays open»)
- **Endres ikke:** `startRound`, resultatene og streaken.

## 4. Verification Checklist
- [x] Headless Edge med falsk dato 5. jan 2027 og fire lagrede digs, på 390 og 1100 px:
  - januar, desember og november med riktig antall
  - pilene stopper i begge ender
  - en dag som ikke er gravd, starter «Past Dig #4»
  - en gravd dag viser resultatet
  - i dag starter Today's Dig
- [x] Ingen konsollfeil. `npm test` grønn.
