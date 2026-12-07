# Núna: prompt fyrir byggingarlotur plananna

Eitt prompt á hvert plan, í byggingarröð. Triggerinn í Huginn hreinsar næsta skref og prompt spjaldsins þegar plan fer í done, svo lotan sem klárar plan skrifar promptið fyrir næsta plan héðan, orðrétt, í skrá í kerfistemp og svo:

```bash
node cli/huginn.mjs item set 03a9bf9a --project metta --status ready --next-step "<lína næsta skrefs>" --next-prompt-file <skrá>
```

Spjaldið er Huginn: aðeins það sem er núna (03a9bf9a) á borðinu metta.

## Plan A1

Næsta skref: `Plan A1 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein nuna-a1`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan A1

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-nuna-a1-gogn-og-reglur.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md, kafla 5 og 6. Kóðinn er byggður í worktree á greininni nuna-a1 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan f4640ccc). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set f4640ccc --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem Heimir þarf að gera: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --body "..." strax, ekki í lokin. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan A2 á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-nuna-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/nuna-a1. Ekki setja planið í done.

Planið ber migration 0018. Ef tengið neitar henni er það handtak á Heimi með skrána í --payload-file, eins og planið segir, og lotan bíður ekki með annað sem hægt er að gera.
```

## Plan A2

Næsta skref: `Plan A2 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein nuna-a2`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan A2

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-nuna-a2-cli.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md, kafla 6 og 7. Kóðinn er byggður í worktree á greininni nuna-a2 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 28e57795). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 28e57795 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem Heimir þarf að gera: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --body "..." strax, ekki í lokin. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan B á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-nuna-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/nuna-a2. Ekki setja planið í done.

Planið þarf plan A1 á main. Eftir sameiningu breytist spegillinn: keyrðu huginn sync úr D:/Claude Code/metta2/metta2_new (utan þessa repos) og commitaðu docs/huginn þar, eins og kaflinn Merge segir.
```

## Plan B

Næsta skref: `Plan B í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein nuna-b`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan B

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-nuna-b-handtok-a-vefnum.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md, kafla 8. Kóðinn er byggður í worktree á greininni nuna-b eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 4632529a). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 4632529a --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem Heimir þarf að gera: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --body "..." strax, ekki í lokin. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan C á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-nuna-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/nuna-b. Ekki setja planið í done.

Planið þarf plön A1 og A2 á main. Frumgerðin sem Heimir samþykkti er í D:/Claude Code/metta2/metta2_new/.superpowers/brainstorm/5504-1796644821/content/handtok-lesari.html, utan þessa repos: opnaðu hana í vafra til að sjá útlitið. Prófaðu aldrei á raunverulegum handtökum Heimis eða Árna, aðeins á prufuspjaldinu sem planið lýsir.
```

## Plan C

Næsta skref: `Plan C í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein nuna-c`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan C

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-nuna-c-hja-ther-nuna.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md, kafla 6 og 8. Kóðinn er byggður í worktree á greininni nuna-c eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 9a7ec7d0). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 9a7ec7d0 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem Heimir þarf að gera: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --body "..." strax, ekki í lokin. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan D á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-nuna-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/nuna-c. Ekki setja planið í done.

Planið þarf plan B á main. Athugaðu fyrst í Huginn hvort handtakið um að prófa handtökin á vefnum sé hakað eða hvort Heimir hafi skrifað athugasemdir við það: ef hann bað um breytingar á línunni eða lesaranum eru þær teknar fyrst, sem eigið verk með eigin rýni.
```

## Plan D

Þetta plan er í metta2_new, ekki í Huginn repoinu.

Næsta skref: `Plan D í nýrri lotu: claude --model opus í vinnusvæðinu D:\Claude Code\metta2 (utan repoins), repoið er metta2_new, grein huginn-nuna-d`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan D

Keyrðu planið docs/superpowers/plans/2026-12-07-huginn-nuna-d-verklag.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið D:\Claude Code\Huginn\huginn\docs\superpowers\specs\2026-12-07-nuna-og-handtok-design.md (í Huginn repoinu, utan metta2_new), kafla 9 til 11. Vinnumappan er D:\Claude Code\metta2\metta2_new. Þetta er lítið verk eftir Small task profile: ein skrá, .claude/skills/huginn/SKILL.md, byggð á greininni huginn-nuna-d í worktree eftir kaflanum Branch workflow í CLAUDE.md, ein Fable rýni á diffið, sameining á main eftir hreina rýni. Engin prufuslóð á við, sannprófunin er Step 9 í planinu.

Huginn (vinnuborðið, verk 03a9bf9a, plan c9b7782b). Tólið er node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs", keyrt úr D:/Claude Code/metta2/metta2_new eða worktree möppunni. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: cd í D:/Claude Code/metta2/metta2_new, git fetch origin, svo EnterWorktree með name huginn-nuna-d, svo git branch -m worktree-huginn-nuna-d huginn-nuna-d ef EnterWorktree bjó greinina til. Svo huginn plan set c9b7782b --status building.
2. Um leið og eitthvað kemur upp sem Heimir þarf að gera: huginn action add 03a9bf9a --owner H strax, ekki í lokin.
3. Þegar rýnin á greininni kemur hrein: sameinaðu eftir Branch workflow, ExitWorktree með remove, og í aðalmöppunni git pull --ff-only origin main.
4. Svo lotulokalistinn í /huginn skillinu í hans röð og kaflinn After the build í planinu: planið í done, og næsta skref spjaldsins verður Tiltekt 2 með promptinu sem stendur í planinu. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Athugaðu fyrst að plan A2 sé í loftinu: huginn --help á að telja upp action snooze, action ack og pull --for. Ef ekki, stöðvaðu og segðu frá því. Þetta plan breytir reglunum sem þú sjálf fylgir: eftir sameiningu gildir nýja skillið, líka í lotulokum þessarar lotu.
```
