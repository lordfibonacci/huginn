# Óskir Heimis eftir prófun: prompt fyrir byggingarlotur plananna

Eitt prompt á hvert plan, J1 til J6. Kaflinn Næsta plan segir hvaða prompt lota skrifar á spjaldið þegar hún klárar plan, og kaflinn Samhliða bygging hvaða plön má byggja á sama tíma. Triggerinn í Huginn hreinsar næsta skref og prompt spjaldsins þegar plan fer í done, svo lotan sem klárar plan skrifar promptið fyrir næsta plan héðan, orðrétt, í skrá í kerfistemp og svo:

```bash
node cli/huginn.mjs item set 03a9bf9a --project metta --status ready --next-step "<lína næsta skrefs>" --next-prompt-file <skrá>
```

Spjaldið er Huginn: aðeins það sem er núna (03a9bf9a) á borðinu metta. Hönnunarskjalið er `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`. Allar loturnar eru í Huginn repoinu. Plan J6 endar á einni breytingu í metta2_new, planið segir hvernig.

## Plan J1

Næsta skref: `Plan J1 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j1`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J1

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j1-lesarinn.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 5.1, 5.2 og 5.10. Kóðinn er byggður í worktree á greininni oskir-j1 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan f77399ff). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set f77399ff --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j1. Ekki setja planið í done.

Planið ber migration 0021. Ef tengið neitar henni er það handtak á Heimi með skrána í --payload-file, og lotan bíður ekki með annað sem hægt er að gera. Gangan í verki 5 setur eitt prufuhandtak á Heimi í um mínútu, planið segir hvernig: segðu frá því í lotulokum.
```

## Plan J2

Næsta skref: `Plan J2 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j2`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J2

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j2-eigin-breyting.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 4 (Bið eftir smelli) og 5.3. Kóðinn er byggður í worktree á greininni oskir-j2 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 65b76580). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 65b76580 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu (þar er eitt handtak á Heimi um hvort biðin sé horfin), og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j2. Ekki setja planið í done.

Planið þarf plan J1 á main: athugaðu á spjaldinu að það sé Lokið áður en þú byrjar, annars stöðvaðu og segðu Heimi. Ef fall í src/vinnubord/lib/api.ts eða ActionReader.tsx fékk annað heiti eða aðra lögun í J1 en plan J2 gerir ráð fyrir (changeAnswer, moveAction, editForm), stöðvaðu og segðu Heimi: Fable lota leiðréttir planið fyrst. Mælingin í verki 1 er gerð áður en nokkru er breytt.
```

## Plan J3

Næsta skref: `Plan J3 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j3`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J3

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j3-hja-ther-nuna.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 5.4 og 5.5. Kóðinn er byggður í worktree á greininni oskir-j3 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 8dbee96c). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 8dbee96c --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j3. Ekki setja planið í done.

Planið á engar forsendur og má byggja samhliða öðrum J plönum. Það breytir hvorki ActionReader.tsx, ActionThread.tsx, useBoardData.ts né föllum sem til eru í api.ts: ef verk virðist þurfa þess, stöðvaðu og segðu Heimi.
```

## Plan J4

Næsta skref: `Plan J4 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j4`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J4

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j4-saga-bidar.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 4 (Saga fyrri biðar) og 5.9. Kóðinn er byggður í worktree á greininni oskir-j4 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan f6306f67). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set f6306f67 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j4. Ekki setja planið í done.

Planið á engar forsendur og má byggja samhliða öðrum J plönum. Það bætir einu falli aftast í api.ts og breytir hvorki useBoardData.ts, ActionReader.tsx né föllum sem til eru í api.ts: ef verk virðist þurfa þess, stöðvaðu og segðu Heimi.
```

## Plan J5

Næsta skref: `Plan J5 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j5`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J5

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j5-mynd-i-spjalli.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 4 (Mynd í spjalli), 5.6 og 5.7. Kóðinn er byggður í worktree á greininni oskir-j5 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 6cae0c38). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 6cae0c38 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu (þar er handtak á Heimi um að líma skjáskot úr eigin tölvu og síma), og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j5. Ekki setja planið í done.

Planið þarf plön J1 og J2 á main: athugaðu á spjaldinu að þau séu Lokið áður en þú byrjar, annars stöðvaðu og segðu Heimi. Ef announce, LocalRow eða skrifföllin í src/vinnubord/lib/api.ts fengu annað heiti eða aðra lögun í J2 en plan J5 gerir ráð fyrir, stöðvaðu og segðu Heimi: Fable lota leiðréttir planið fyrst. Planið ber migration. Ef tengið neitar henni er það handtak á Heimi með skrána í --payload-file, og lotan bíður ekki með annað sem hægt er að gera.
```

## Plan J6

Næsta skref: `Plan J6 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein oskir-j6`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan J6

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-08-oskir-j6-mynd-tolid-og-verklag.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md, kafla 5.8. Kóðinn er byggður í worktree á greininni oskir-j6 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan fffce459). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set fffce459 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir. Síðasta verk plansins er breyting á /huginn skillinu í D:\Claude Code\metta2\metta2_new (utan þessa repos), á eigin grein þar: planið segir skrefin.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-08-oskir-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/oskir-j6. Ekki setja planið í done.

Planið þarf plan J5 á main: athugaðu á spjaldinu að það sé Lokið áður en þú byrjar, annars stöðvaðu og segðu Heimi.
```

## Næsta plan

Keðjan er J1, J2, J5, J6. J3 og J4 standa utan hennar. Forsendur hvers plans:

| Plan | Þarf að vera Lokið á spjaldinu |
|---|---|
| J1 | ekkert |
| J2 | J1 |
| J3 | ekkert |
| J4 | ekkert |
| J5 | J1 og J2 |
| J6 | J5 |

Lota sem setur plan í done les plönin á spjaldinu (`item.md` eftir `sync`, eða `pull --json`) og:

- skrifar næsta skref og prompt fyrir fyrsta planið í röðinni J1, J2, J5, J6, J3, J4 sem er Á eftir (hvorki Í byggingu né Lokið) og á forsendur sínar Lokið, orðrétt úr kafla þess plans hér,
- sleppir `--status ready` í skipuninni ef annað plan spjaldsins er Í byggingu, því þá á spjaldið að standa í Í byggingu,
- skrifar ekkert prompt ef ekkert plan uppfyllir þetta en eitthvert er enn Í byggingu eða Á eftir, og segir í summary hvaða plön eru eftir og á hverju þau bíða,
- fer eftir kaflanum Þegar síðasta planið er komið í done ef öll sex eru Lokið.

## Samhliða bygging

Mest tvær byggingarlotur í einu, hvor í sínu worktree. Spjaldið geymir aðeins eitt prompt, svo Heimir límir promptið fyrir hina lotuna héðan.

| Umferð | Plön | Skilyrði |
|---|---|---|
| 1 | J1 og J3 | Engar forsendur. J1 er lesarinn, J3 er listinn Hjá þér núna |
| 2 | J2 og J4 | J2 þarf J1. J2 er `api.ts` og `useBoardData.ts`, J4 er spjaldið og eitt nýtt fall aftast í `api.ts` |
| 3 | J5 | J1 og J2 Lokið |
| 4 | J6 | J5 Lokið |

Ekki samhliða: tvö plön úr keðjunni J1, J2, J5, J6 (sömu föll í `api.ts` og sömu skrár lesarans).

Reglur þegar tvær lotur eru í gangi í Huginn repoinu:

- Lotan sem sameinar seinni gerir `git fetch origin` og `git rebase origin/main` eins og kaflinn Merge segir. Árekstrar verða helst í `CLAUDE.md`, `en.json`, `is.json` og aftast í `api.ts`: báðar breytingar standa, árekstrarskrárnar fara í rýni aftur, og `npm run test` og `npm run build` keyra eftir rebase.
- `npm run smoke:hg` og `npm run timing:hg` skrifa í lifandi gagnagrunninn: aldrei í tveimur lotum á sama tíma.
- Númer framvinduskjals og migration er tekið þegar skráin er búin til, eftir `git fetch origin`: næsta lausa númer á `origin/main` og á opnum greinum.
- Hvor lota setur aðeins sitt eigið plan í building og done.

## Þegar síðasta planið er komið í done

Ekkert nýtt prompt. Styttu kaflann Óskir Heimis eftir prófun í lýsingu spjaldsins í tvær línur, með slóð á hönnunarskjalið og framvinduskjölin (`item set 03a9bf9a --body-file <skrá>`, skráin byrjar á núverandi `body` úr `pull --json`), og skrifaðu summary: byggt og í loftinu, og það sem Heimir prófar er í opnu handtökunum hans. Spjaldið fer sjálft í bið eftir þeim sem á elsta opna handtakið.
