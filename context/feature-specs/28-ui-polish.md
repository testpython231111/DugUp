# Feature Spec 28: UI-puss etter Spec 22–27

_Status: eier ba om det 2026-11-30 («Sjekk at alt i UI er greit, ser pet av og til står i veien for forgotten by history kronen, og sett outfits først i wardrobe. Ser også ut som pickaxe og excalibur sin PNG er rare»)._

## 1. Goal
Tre ting eier så:
- Kjæledyret står i veien for kronetrofeet.
- Wardrobe skal åpne på Outfits.
- Ikonene for Pickaxe og Excalibur ser rare ut.

Alt annet i UI-et skal sjekkes på mobil og desktop. **Ikke med:** nytt innhold og endringer i spillreglene.

## 2. Design & Architecture Decisions
- **Kjæledyret:**
  - Hvor det sto før:
    - I leiren sto det til venstre for figuren, helt inntil kassa.
    - Under graving sto det ved venstre kant av sjakten, rett foran kassa og trofeet.
  - Nå holder det seg til høyre for figuren og vender mot venstre:
    - I leiren står det i luken mellom figuren og skiltet (`cx + 7`) og ser mot figuren.
    - Under graving står det ved høyre kant av sjakten (`sR + 2`) og ser ned i den, foran hjørnet av skiltet.
  - Det vender mot høyre bare mens det går mot høyre.
  - Hjertet kommer fra hodet, som nå er på venstre side.
  - Forhåndsvisningen i Wardrobe viser det på samme sted.
- **Wardrobe:** Outfits er første fane og den som åpnes. Sites kommer som nummer to.
- **Verktøyikonene:** ikonene tegnes ved å rotere verktøyet 45 grader. Da brytes tynne deler opp: hakkehodet blir til spredte streker, og parerstangen på Excalibur blir grøt.
  - Pickaxe og Excalibur har fått håndtegnede ikoner (`icon`, 18×18, med egen palett `ipal`), slik effektene har.
  - `previewTool` bruker ikonet når det finnes. Det gjelder både Wardrobe og opplåsningsboksen.
  - I scenen tegnes verktøyet som før.
- **Lagring:** ingen endring.

## 3. Implementation Details & Scope Boundaries
- **Endres:**
  - `js/app.js`: `petSpot`, `drawPet`, `petHop`, `previewSite`, `previewTool`, `TOOLS` (ikoner) og `wardTab`.
  - `index.html`: rekkefølgen på fanene og panelene i Wardrobe.
  - `tools/check.mjs`: ikonene får plass i 20×20 og bruker bare egen palett.
- **Endres ikke:** scenen uten kjæledyr, feiringen og hvordan verktøyene tegnes i scenen.

## 4. Verification Checklist
- [x] `npm test` grønn (49).
- [x] Headless Edge, alle fire kjæledyr med kronetrofeet, på 390 og 1100 px:
  - i leiren, under en tier 6-feiring, ved sjakten og dypt nede
  - trofeet er aldri dekket
- [x] Headless Edge, Wardrobe: åpner på Outfits, og alle fem fanene er sett på mobil. Verktøyikonene er sett forstørret og i Wardrobe.
- [x] Headless Edge, resten av UI-et: leiren og museet på mobil og desktop. Ingen konsollfeil.
- [x] Uten kjæledyr er scenen og feiringen piksel-identiske med før (5 tilstander på 2 bredder, og 30 bilder av feiringen).
