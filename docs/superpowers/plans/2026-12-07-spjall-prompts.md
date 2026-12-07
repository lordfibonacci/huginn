# Spjall í handtaki og bið eftir utanaðkomandi: prompt fyrir byggingarlotur plananna

Eitt prompt á hvert plan, í byggingarröð: E1, E2, G, F1, F2, H1, H2. H1 og H2 (bið eftir utanaðkomandi) þurfa aðeins E1 og E2 og má taka fram fyrir G, F1 og F2 ef Heimir biður um það: kaflarnir Plan H1 og Plan H2 segja hvað lotan skrifar þá á spjaldið. Triggerinn í Huginn hreinsar næsta skref og prompt spjaldsins þegar plan fer í done, svo lotan sem klárar plan skrifar promptið fyrir næsta plan héðan, orðrétt, í skrá í kerfistemp og svo:

```bash
node cli/huginn.mjs item set 03a9bf9a --project metta --status ready --next-step "<lína næsta skrefs>" --next-prompt-file <skrá>
```

Úr metta2_new (plan G) er skipunin án `--project metta` og tólið er `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs"`.

Spjaldið er Huginn: aðeins það sem er núna (03a9bf9a) á borðinu metta. Hönnunarskjölin eru `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md` (plön E1 til G) og `docs/superpowers/specs/2026-12-07-bid-eftir-utanadkomandi-design.md` (plön H1 og H2).

## Plan E1

Næsta skref: `Plan E1 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein spjall-e1`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan E1

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-spjall-e1-gogn-og-reglur.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md, kafla 5 og 6. Kóðinn er byggður í worktree á greininni spjall-e1 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 80814d7e). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 80814d7e --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan E2 á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-e1. Ekki setja planið í done.

Planið ber migration 0019. Ef tengið neitar henni er það handtak á Heimi með skrána í --payload-file, eins og planið segir, og lotan bíður ekki með annað sem hægt er að gera.
```

## Plan E2

Næsta skref: `Plan E2 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein spjall-e2`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan E2

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-spjall-e2-cli.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md, kafla 6 og 7. Kóðinn er byggður í worktree á greininni spjall-e2 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan df1a32cd). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set df1a32cd --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan G á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-e2. Ekki setja planið í done.

Planið þarf plan E1 á main. Eftir sameiningu breytist spegillinn: keyrðu huginn sync úr D:/Claude Code/metta2/metta2_new (utan þessa repos) og commitaðu docs/huginn þar, eins og kaflinn Merge segir. Ef skipun, rofi eða lína í úttaki fékk annað heiti en planið segir (comment reply, --to, pull --unanswered, sviginn í pull --brief), segðu það í summary spjaldsins: plan G afritar þau í skillið.
```

## Plan G

Næsta skref: `Plan G í nýrri lotu: claude --model opus í vinnusvæðinu D:\Claude Code\metta2 (utan repoins), repoið er metta2_new, grein huginn-spjall-g`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan G

Keyrðu planið docs/superpowers/plans/2026-12-07-huginn-spjall-g-verklag.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið D:\Claude Code\Huginn\huginn\docs\superpowers\specs\2026-12-07-spjall-i-handtaki-design.md (utan metta2_new), kafla 9. Vinnumappan er D:\Claude Code\metta2\metta2_new. Breytingin er byggð á greininni huginn-spjall-g í worktree eftir kaflanum Branch workflow í CLAUDE.md. Þetta er lítið verk eftir Small task profile: eitt commit, ein Fable rýni á diffið, sameining á main. Engin prufuslóð á við, sannprófunin er Step 9 í planinu.

Huginn (vinnuborðið, verk 03a9bf9a, plan ea809802). Tólið er node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs", keyrt úr D:/Claude Code/metta2/metta2_new eða worktree möppunni. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: cd í D:/Claude Code/metta2/metta2_new, git fetch origin, svo EnterWorktree með name huginn-spjall-g (eða path .claude/worktrees/huginn-spjall-g ef hún er til frá fyrri lotu), svo git branch -m worktree-huginn-spjall-g huginn-spjall-g ef EnterWorktree bjó greinina til. Svo huginn plan set ea809802 --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir eða Árni getur gert: huginn action add 03a9bf9a --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu.
3. Þegar Fable rýnin á diffinu kemur hrein: sameinaðu eftir Branch workflow (fetch, rebase, build, ff push á main, grein eydd á origin), ExitWorktree með remove, og í aðalmöppunni git pull --ff-only origin main.
4. Svo kaflinn After the build í planinu og lotulokalistinn í /huginn skillinu í hans röð. Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan F1 á spjaldið, orðrétt úr D:\Claude Code\Huginn\huginn\docs\superpowers\plans\2026-12-07-spjall-prompts.md (utan metta2_new). Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, ExitWorktree með keep, og skrifaðu summary um hvar planið stendur. Ekki setja planið í done.

Planið þarf plan E2 í loftinu: huginn --help verður að telja upp comment reply og pull --unanswered. Athugaðu í summary spjaldsins hvort plan E2 breytti heiti á skipun, rofa eða línu í úttaki. Ef svo er, stöðvaðu og segðu Heimi: Fable lota leiðréttir planið fyrst.
```

## Plan F1

Næsta skref: `Plan F1 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein spjall-f1`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan F1

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-spjall-f1-thradur-i-lesara.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md, kafla 6 og 8. Kóðinn er byggður í worktree á greininni spjall-f1 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 783e083b). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 783e083b --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan F2 á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-f1. Ekki setja planið í done.

Planið þarf plön E1 og E2 á main og plan G sameinað í metta2_new: athugaðu á spjaldinu að þau þrjú séu Lokið áður en þú byrjar. Kaflinn Huginn writes ber eitt handtak á Heimi (prófa spjall í handtaki), það er skrifað áður en planið fer í done.
```

## Plan F2

Næsta skref: `Plan F2 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein spjall-f2`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan F2

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-spjall-f2-merki.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md, kafla 6 og 8. Kóðinn er byggður í worktree á greininni spjall-f2 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 6ce7c860). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 6ce7c860 --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Eftir plan F2 í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-f2. Ekki setja planið í done.

Planið þarf plan F1 á main. Athugaðu í Huginn hvort handtakið um að prófa spjall í handtaki er svarað: ef Heimir bað þar um lagfæringu á útliti eða orðalagi sem snertir línurnar, taktu hana með og segðu frá því í lotulokum.
```

## Eftir plan F2

- Ef plan H1 er enn Á eftir á spjaldinu: skrifaðu næsta skref og prompt fyrir plan H1 héðan.
- Annars, ef plan H2 er enn Á eftir: skrifaðu næsta skref og prompt fyrir plan H2 héðan.
- Annars er spjaldið búið: kaflinn Þegar síðasta planið er komið í done.

## Plan H1

Næsta skref: `Plan H1 í nýrri lotu: claude --model opus í D:\Claude Code\Huginn\huginn (Huginn repoið, utan metta2_new), grein bid-h1`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan H1

Þessi lota er í Huginn repoinu, D:\Claude Code\Huginn\huginn, utan metta2_new. Lestu CLAUDE.md repoins fyrst.

Keyrðu planið docs/superpowers/plans/2026-12-07-bid-h1-utanadkomandi.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið docs/superpowers/specs/2026-12-07-bid-eftir-utanadkomandi-design.md. Kóðinn er byggður í worktree á greininni bid-h1 eins og Global Constraints í planinu segja: commit á hvert verk, rýni eftir hvert verk, Fable rýni á alla greinina í lokin og rýni á hverja lagfæringarumferð, sameining á main aðeins eftir hreina lokarýni.

Huginn (vinnuborðið, verk 03a9bf9a, plan 4c90d74f). Tólið er node cli/huginn.mjs og hver skipun ber --project metta, því engin .huginn-project skrá er í þessu repoi. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: git fetch origin, worktree-ið, svo node cli/huginn.mjs plan set 4c90d74f --project metta --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir getur gert: node cli/huginn.mjs action add 03a9bf9a --project metta --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu í metta2_new. SQL fer í skrá og --payload-file. Haltu svo áfram með næsta verk ef hægt er.
3. Þegar lokarýnin er hrein: sameining eins og kaflinn Merge í planinu segir.
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: skrifaðu næsta skref og prompt fyrir plan H2 á spjaldið, orðrétt úr docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/bid-h1. Ekki setja planið í done.

Planið þarf plön E1 og E2 á main: athugaðu á spjaldinu að þau séu Lokið áður en þú byrjar, annars stöðvaðu og segðu Heimi. Planið ber migration 0020. Ef tengið neitar henni er það handtak á Heimi með skrána í --payload-file, og lotan bíður ekki með annað sem hægt er að gera.
```

## Plan H2

Næsta skref: `Plan H2 í nýrri lotu: claude --model opus í vinnusvæðinu D:\Claude Code\metta2 (utan repoins), repoið er metta2_new, grein huginn-bid-h2`

```text
Lotuheiti: Huginn: aðeins það sem er núna, plan H2

Keyrðu planið docs/superpowers/plans/2026-12-07-huginn-bid-h2-verklag.md með superpowers:subagent-driven-development. Lestu fyrst hönnunarskjalið D:\Claude Code\Huginn\huginn\docs\superpowers\specs\2026-12-07-bid-eftir-utanadkomandi-design.md (utan metta2_new). Vinnumappan er D:\Claude Code\metta2\metta2_new. Breytingin er byggð á greininni huginn-bid-h2 í worktree eftir kaflanum Branch workflow í CLAUDE.md. Þetta er lítið verk eftir Small task profile: eitt commit, ein Fable rýni á diffið, sameining á main. Engin prufuslóð á við, sannprófunin er Step 5 í planinu.

Huginn (vinnuborðið, verk 03a9bf9a, plan 49c8fdaa). Tólið er node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs", keyrt úr D:/Claude Code/metta2/metta2_new eða worktree möppunni. Fjögur föst augnablik, án þess að Heimir biðji um það:

1. Í upphafi: cd í D:/Claude Code/metta2/metta2_new, git fetch origin, svo EnterWorktree með name huginn-bid-h2 (eða path .claude/worktrees/huginn-bid-h2 ef hún er til frá fyrri lotu), svo git branch -m worktree-huginn-bid-h2 huginn-bid-h2 ef EnterWorktree bjó greinina til. Svo huginn plan set 49c8fdaa --status building. Verkið fer þá sjálft í "Í byggingu".
2. Um leið og eitthvað kemur upp sem aðeins Heimir eða Árni getur gert: huginn action add 03a9bf9a --owner H --title "..." --kind check|yesno|text --body "..." strax, ekki í lokin, eftir kaflanum Hvernig handtak er skrifað í /huginn skillinu.
3. Þegar Fable rýnin á diffinu kemur hrein: sameinaðu eftir Branch workflow (fetch, rebase, build, ff push á main, grein eydd á origin), ExitWorktree með remove, og í aðalmöppunni git pull --ff-only origin main.
4. Svo kaflinn After the build í planinu (þar með tiltektin með Heimi, Brynja: tilboð fyrst) og lotulokalistinn í /huginn skillinu í hans röð. Þegar planið er komið í done: ef eitthvert planið E2, G, F1 eða F2 er enn Á eftir á spjaldinu, skrifaðu næsta skref og prompt fyrir það fyrsta þeirra í þessari röð, orðrétt úr D:\Claude Code\Huginn\huginn\docs\superpowers\plans\2026-12-07-spjall-prompts.md (utan metta2_new). Annars er spjaldið búið: kaflinn Þegar síðasta planið er komið í done í sömu skrá. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, ExitWorktree með keep, og skrifaðu summary um hvar planið stendur. Ekki setja planið í done.

Planið þarf plan H1 í loftinu: huginn --help verður að telja upp --waits-for í item snooze.
```

## Þegar síðasta planið er komið í done

Ekkert nýtt prompt. Styttu kaflana Spjall í handtaki og Bið eftir utanaðkomandi í lýsingu spjaldsins í tvær línur hvorn, með slóðum á hönnunarskjölin og framvinduskjölin (`item set 03a9bf9a --body-file <skrá>`, skráin byrjar á núverandi `body` úr `pull --json`), og skrifaðu summary: byggt og í loftinu, og það sem Heimir prófar er í opnu handtökunum hans. Spjaldið fer sjálft í bið eftir þeim sem á elsta opna handtakið.
