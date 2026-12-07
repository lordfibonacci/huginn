# Spjall í handtaki og bið eftir utanaðkomandi: prompt fyrir byggingarlotur plananna

Eitt prompt á hvert plan, í röðinni E1, E2, G, F1, F2, H1, H2. Kaflinn Næsta plan segir hvaða prompt lota skrifar á spjaldið þegar hún klárar plan, og kaflinn Samhliða bygging hvaða plön má byggja á sama tíma. Triggerinn í Huginn hreinsar næsta skref og prompt spjaldsins þegar plan fer í done, svo lotan sem klárar plan skrifar promptið fyrir næsta plan héðan, orðrétt, í skrá í kerfistemp og svo:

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
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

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
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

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
4. Svo kaflinn After the build í planinu og lotulokalistinn í /huginn skillinu í hans röð. Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í D:\Claude Code\Huginn\huginn\docs\superpowers\plans\2026-12-07-spjall-prompts.md (utan metta2_new). Segðu Heimi í fáum línum hvað var skrifað í Huginn.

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
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-f1. Ekki setja planið í done.

Planið þarf plan E1 á main til að byrja: athugaðu á spjaldinu að það sé Lokið. Verk 1 til 3 má byggja þótt E2 og G séu enn opin. Verk 4 (gangan á prufuslóðinni) þarf plan E2 á main, og sameiningin bíður þar til plan G er Lokið á spjaldinu, svo lotur kunni að svara áður en nokkur getur spurt. Ef E2 eða G er ekki búið þegar þar að kemur: pushaðu greinina, skrifaðu summary og stöðvaðu, framhaldslota klárar. Kaflinn Huginn writes ber eitt handtak á Heimi (prófa spjall í handtaki), það er skrifað áður en planið fer í done.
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
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, gerðu lið 2 fyrir það sem þegar er ljóst, og skrifaðu summary um hvar planið stendur og að framhaldslota fari inn í .superpowers/wt/spjall-f2. Ekki setja planið í done.

Planið þarf plan F1 á main. Athugaðu í Huginn hvort handtakið um að prófa spjall í handtaki er svarað: ef Heimir bað þar um lagfæringu á útliti eða orðalagi sem snertir línurnar, taktu hana með og segðu frá því í lotulokum.
```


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
4. Svo kaflinn Huginn writes í planinu, og lotulok repoins (End-of-session rituals í CLAUDE.md). Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í docs/superpowers/plans/2026-12-07-spjall-prompts.md. Segðu Heimi í fáum línum hvað var skrifað í Huginn.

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
4. Svo kaflinn After the build í planinu (þar með tiltektin með Heimi, Brynja: tilboð fyrst) og lotulokalistinn í /huginn skillinu í hans röð. Þegar planið er komið í done: farðu eftir kaflanum Næsta plan í D:\Claude Code\Huginn\huginn\docs\superpowers\plans\2026-12-07-spjall-prompts.md (utan metta2_new). Segðu Heimi í fáum línum hvað var skrifað í Huginn.

Ef lotan stöðvast í miðju verki: pushaðu greinina, ExitWorktree með keep, og skrifaðu summary um hvar planið stendur. Ekki setja planið í done.

Planið þarf plan H1 í loftinu: huginn --help verður að telja upp --waits-for í item snooze.
```

## Næsta plan

Röðin er E2, G, F1, F2, H1, H2. Forsendur hvers plans:

| Plan | Þarf að vera Lokið á spjaldinu |
|---|---|
| E2 | E1 |
| G | E2 |
| F1 | E1 til að byrja. Verk 4 þarf E2 á main og sameiningin þarf G |
| F2 | F1 |
| H1 | E2 |
| H2 | H1 og G (sama skrá og G breytir) |

Lota sem setur plan í done les plönin á spjaldinu (`item.md` eftir `sync`, eða `pull --json`) og:

- skrifar næsta skref og prompt fyrir fyrsta planið í röðinni sem er Á eftir (hvorki Í byggingu né Lokið) og á forsendur sínar Lokið, orðrétt úr kafla þess plans hér,
- sleppir `--status ready` í skipuninni ef annað plan spjaldsins er Í byggingu, því þá á spjaldið að standa í Í byggingu,
- skrifar ekkert prompt ef ekkert plan uppfyllir þetta en eitthvert er enn Í byggingu eða Á eftir, og segir í summary hvaða plön eru eftir og á hverju þau bíða,
- fer eftir kaflanum Þegar síðasta planið er komið í done ef öll sjö eru Lokið.

## Samhliða bygging

Mest tvær byggingarlotur í einu, hvor í sínu worktree. Spjaldið geymir aðeins eitt prompt, svo Heimir límir promptið fyrir hina lotuna héðan.

| Umferð | Plön | Skilyrði |
|---|---|---|
| 1 | E1 | |
| 2 | E2 og F1 | E1 Lokið. Snerta ekki sömu kóðaskrár (E2 er `cli/`, F1 er `src/`) |
| 3 | G og H1 | E2 Lokið. G er í metta2_new, H1 í Huginn repoinu. F1 má enn vera í gangi |
| 4 | F2 og H2 | F2 þarf F1, H2 þarf H1 og G. F2 er í Huginn repoinu, H2 í metta2_new |

Ekki samhliða: E2 og H1 (sömu föll í `cli/lib/format.mjs` og `status.mjs`), G og H2 (sama skrá), F1 og F2.

Reglur þegar tvær lotur eru í gangi í Huginn repoinu:

- Lotan sem sameinar seinni gerir `git fetch origin` og `git rebase origin/main` eins og kaflinn Merge segir. Árekstrar verða helst í `CLAUDE.md`, `en.json`, `is.json` og `cli/lib/parity.test.mjs`: báðar breytingar standa, árekstrarskrárnar fara í rýni aftur, og `npm run test` og `npm run build` keyra eftir rebase.
- `npm run smoke:hg` skrifar í lifandi gagnagrunninn: aldrei í tveimur lotum á sama tíma.
- Hvor lota setur aðeins sitt eigið plan í building og done.

## Þegar síðasta planið er komið í done

Ekkert nýtt prompt. Styttu kaflana Spjall í handtaki og Bið eftir utanaðkomandi í lýsingu spjaldsins í tvær línur hvorn, með slóðum á hönnunarskjölin og framvinduskjölin (`item set 03a9bf9a --body-file <skrá>`, skráin byrjar á núverandi `body` úr `pull --json`), og skrifaðu summary: byggt og í loftinu, og það sem Heimir prófar er í opnu handtökunum hans. Spjaldið fer sjálft í bið eftir þeim sem á elsta opna handtakið.
