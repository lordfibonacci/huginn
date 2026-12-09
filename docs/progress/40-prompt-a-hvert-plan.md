# 40. Prompt á hvert plan: every plan carries its build prompt and the plans it needs

Plan: `docs/superpowers/plans/2026-12-09-prompt-a-hvert-plan.md`. Spec: `docs/superpowers/specs/2026-12-09-prompt-a-hvert-plan-design.md`. Huginn card `5d889756`. Migration 0023, applied through MCP by the controller on 2026-12-09.

## What was built

A card with several plans held one build prompt, the card's own, and nothing said which plan came next or which could run side by side. Now every plan carries its own build prompt and the plans of the same card it needs done first, and a plan can be stopped with a reason. The Staða tab says which plans may be built now, each plan that may be built offers "Afrita prompt", a plan that waits or is stopped has no button, and "Halda áfram" copies the prompt of the next plan. A card whose plans carry no prompt, needs or hold looks exactly as before.

- Task 1 (87ff687): migration `0023_hg_plan_prompt_needs`. `hg_plans` gets `prompt` (text, null), `needs` (uuid[], not null, default `'{}'`) and `hold` (text, null). Additive, no trigger change, so a prompt, needs or hold write logs no event and turns nothing unread. `npm run smoke:hg` scenario 21 proves it (`ok 21/21`).
- Task 2 (be5d0d6): `src/vinnubord/lib/planOrder.ts`, the one rule. `usesOrder` (a plan has a prompt, a needs entry or a hold), `planStates` (open, waiting, held, building, done), `orderLine` (the line above the list: one plan, several side by side, or beside what is building), `nextPlan`, `needsProblem` (unknown, self, cycle), `planShort` and `joinNames`. An id in `needs` that is gone counts as done.
- Task 3 (b3b7558, review fix 6362ab5): `cli/lib/planOrder.mjs`, a copy without the types, pinned by `parity.test.mjs`. In `cli/lib/write.mjs`: `promptOf` (reads a prompt file, drops a byte order mark, an empty file clears), `parseNeeds`, `parseHold` (at most 80 characters) and `guardStart`.
- Task 4 (da62627): the commands. `plan add` and `plan set` take `--prompt-file`, `--needs pid,pid|none` and `--hold "ástæða"|none`; `plan set` also takes `--name` and `--path`, and refuses `--status building` on a plan that waits or is stopped unless `--force` is given. `plan prompt <pid>` prints the prompt and nothing else. `updatePlan` in `cli/lib/ops.mjs` replaces `setPlanStatus`.
- Task 5 (5d58954, review fix 50491cb): the mirror. In `item.md` every open plan carries `- Auðkenni:`. On a card that uses the order one line under `## Plön` says which plans may be built now, a plan not started carries `- Röð: má byggja núna`, `- Röð: bíður <plön>` or `- Stöðvað: <ástæða>`, a plan with a prompt carries `- Prompt: skráð, huginn plan prompt <auðkenni>` and a plan that may be built without one carries `- Prompt: vantar`. The prompt text is never in the mirror. `sync` warns about a plan that may be built and has no prompt.
- Task 6 (6f7498b): the web. `PlanList` draws `.hg-plan-now` above the list and under each plan a `.hg-plan-order` row: "Má byggja núna" (`.hg-plan-open`), "Prompt vantar", "Bíður: ..." or "Stöðvað: ...", and the button "Afrita prompt" (`.hg-plan-copy`) on an open or building plan with a prompt. `resumePrompt` in `lib/continuation.ts` takes the prompt of `nextPlan` before the card's own, and the hint beside "Halda áfram" says "Afritar prompt fyrir Plan A.". Ten new strings in `en.json` and `is.json`.
- Task 7: the walk, this doc, `cli/README.md` and `CLAUDE.md`.
- Tasks 8 and 9 run in metta2_new after the merge: the skill text, and the data move of the plans of "Kennsla: Áhættumat".

## Rulings

1. Three columns, not the two the card and the session prompt named. The spec and the plan both carry `hold`, the reason a plan must not start yet. Cost if wrong: one unused nullable column.
2. The controller applied migration 0023 through MCP before Task 1 was dispatched, since a subagent may lack the connector. The implementer wrote the same SQL to the file, the README and smoke scenario 21.
3. Task 1 review, Minor, rejected: no event counted by `item_id` only. `hg_log_event` stamps `item_id` on plan events, and the plan mandates the check as written.
4. Task 1 review, Minor, rejected: no assertion on `hg_unread`. `hg_unread` reads `hg_events` only, so no event means nothing unread.
5. Task 1 review, Minor, rejected: `needs` has no foreign key. The spec says an unknown id counts as done, and `planOrder.test.ts` has "a needed plan that is gone".
6. Task 2 review, Minor, accepted: no test that `needsProblem` finds a cycle that does not run through the plan itself. Carried into Task 3: one assertion in `planOrder.test.ts` and one parity board.
7. Task 2 review, Minor, rejected: two plans with the same short name would repeat a name in a line. Plans on one card carry distinct letters by habit.
8. Task 3 review, fixed (6362ab5): the byte order mark in the `promptOf` pattern was a raw character in the source. It is written as an escape now.
9. Task 4 review, Minor, rejected: `listPlans` imported out of alphabetical order. Cosmetic.
10. Task 5 security review, fixed (50491cb): the short plan names in the order line, in `- Röð: bíður` and in the `sync` warning did not pass through `oneLine`, unlike every other plan name in `mirror.mjs`, so a name with a newline could break the structure of `item.md`. The order line was also moved to its planned place.
11. Task 6 note, intended: a building plan with a hold shows as building and offers its prompt. The spec defines a hold as the reason a plan that is not started must not start, and `planOrder.test.ts` "a building or done plan is never held" pins it.
12. Task 6 concerns, accepted as they are: a card prompt of only whitespace is dropped, the copy is not normalised, and the panel holds several `role="status"` spans. All three match `ResumeButton` and the test in the brief.
13. Task 7 walk: the first run opened the card from the Task 4 walk, closed as dropped under the same title, and the second could not click the card at 390 by 844, where the board leaves it outside the viewport. Both were the one off script, not the code: it now skips `.hg-card-closed` and opens the card by focus and Enter when a click cannot reach it. Each run made its own scratch card, and all three were closed as dropped.
14. Final review F1, fixed (cb77edf): the refusal lines of `guardStart` named the way past the guard (`--hold none`, `--force`). The spec says a session started too early stops at its first command, so the lines now tell the session to stop and tell Heimir, and say `--force` is only for when he says so.
15. Final review F2, fixed (cb77edf): a hold is only for a plan that is not started. `plan set` refuses a hold reason when the plan as the command leaves it is building or done, and `plan add` refuses one with `--status building` or `--status done`, before any write, with "Aðeins plan sem er ekki byrjað má stöðva. Planið er Í byggingu." (or Lokið). `--hold none` is always accepted. The decision is `holdRefused` in `cli/lib/write.mjs`.
16. Final review F3, fixed (cb77edf): `.hg-pn-sec p` beat `.hg-plan-now` on margin, so `--hg-plan-now-margin` never applied. The rule is now `.hg-pn-sec .hg-plan-now`.

## Walk

On a local preview, as the smoke user, the one off walk of Task 7 on a scratch card "Prófun: röð plana" (four plans: A and B with a prompt, C with a prompt and needs A and B, D with no prompt and needs C, and B's prompt on the card too) printed:

```
ok   1 the line reads "Má byggja núna, samhliða: Plan A og Plan B.": Má byggja núna, samhliða: Plan A og Plan B.
ok   2 Plan A: "Má byggja núna" and one "Afrita prompt": Má byggja núna / 1 / Afrita prompt
ok   2 Plan B: "Má byggja núna" and one "Afrita prompt": Má byggja núna / 1 / Afrita prompt
ok   3 Plan C: "Bíður: Plan A og Plan B", no button: Plan C: síðast | Ekki byrjað | Bíður: Plan A og Plan B
ok   3 Plan D: "Bíður: Plan C", no button: Plan D: án prompts | Ekki byrjað | Bíður: Plan C
ok   10 at 390: the button of the open plan is inside the width: {"right":352,"w":390}
ok   4 B copies "Huginn verk #...", last line "Lotuheiti: Prófun: röð plana, plan B", button "Afritað": Huginn verk #3342b738: Prófun: röð plana ... Lotuheiti: Prófun: röð plana, plan B / Afritað
ok   5 hint "Afritar prompt fyrir Plan A.", Halda áfram copies A not B: Afritar prompt fyrir Plan A. / A:true B:false
ok   6 both building: no line, both keep the button, no "Má byggja núna": line 0
ok   7 both done: "Má byggja núna: Plan C.", C has the button, A and B no order line: Má byggja núna: Plan C.
ok   8 C held: "Stöðvað: ...", no button, no line, hint back to the card prompt: Plan C: síðast | Ekki byrjað | Stöðvað: Fable lota uppfærir planið fyrst / Afritar samhengisprompt fyrir nýtt spjall.
ok   9 D open without prompt: "Prompt vantar", no button, no line: Plan D: án prompts | Ekki byrjað | Prompt vantar
ok   11 a card without the order: no line, no order rows: plans 1
ok all
```

Check 10 ran at 390 by 844 in state 1, right after check 3, so the phone picture shows the same state as the desktop one. The scratch card `3342b738` was closed as dropped (Hætt við). In both pictures the line "Má byggja núna, samhliða: Plan A og Plan B." sits between the heading "Plön" and the first plan, and "Afrita prompt" sits at the right edge of the plan's own box, on the line of "Má byggja núna" under the name.

The CLI walk of Task 4 on scratch card `8cd9d904`, closed as dropped, gave 18 of 18 lines as expected:

```
1 ids captured (A 08ce7eb1, B 9ea249af): ok
2 plan prompt A prints the two lines (Lotuheiti..., blank, Keyrðu planið.): ok
3 plan prompt B: "Villa: Planið ber ekkert prompt." exit 1: ok
4 set B --prompt-file: "Plan #9ea249af: Plan B: svo, Á eftir.": ok
5 od: "L o t u h e i t i", no BOM: ok
6 A --needs B: "--needs fer í hring: plan sem beðið er eftir bíður þegar eftir þessu plani.": ok
7 A --needs A: "Plan getur ekki beðið eftir sjálfu sér.": ok
8 --needs 0c1d2e3f: "--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.": ok
9 bare set: "Ekkert að breyta: gefðu --status, --name, --path, --prompt-file, --needs eða --hold.": ok
10 rename + needs none: "Plan #9ea249af: Plan B: nýtt nafn, Á eftir.": ok
11 empty prompt file clears: prints rename-style line: ok
12 plan prompt B again: "Planið ber ekkert prompt.": ok
13 set needs A + hold: ok (Á eftir)
14 --status building with hold: "Planið er stöðvað: Fable lota uppfærir planið fyrst. Taktu stöðvunina af með --hold none, eða notaðu --force.": ok
15 --hold none: ok
16 --status building: "Planið bíður eftir Plan A. Með --force byrjar það samt.": ok
17 --force: "Plan #9ea249af: Plan B: nýtt nafn, Í byggingu.": ok
18 item close --dropped: "Verki lokað #8cd9d904: Prófun: röð plana, Hætt við": ok
```

The refusal wording in lines 14 and 16 was changed in the final review fix wave (F1). The two lines now read "Planið er stöðvað: Fable lota uppfærir planið fyrst. Lotan á ekki að byrja það: stöðvaðu og segðu Heimi frá. Fable lota tekur stöðvunina af." and "Planið bíður eftir Plan A. Lotan byrjar of snemma eða á röngu plani: stöðvaðu og segðu Heimi frá. --force aðeins ef hann segir til."

1184 vitest tests in 59 files pass after the final review fix wave (1132 before the plan, 1183 before the fix wave), `npm run build` green, `npm run smoke:hg` `ok 21/21` (Task 7, not run again in the fix wave, which wrote nothing to the database).

## For Heimir to try

After Task 9 has moved the plans of "Kennsla: Áhættumat":

1. Open "Kennsla: Áhættumat", tab Staða. Under the heading "Plön" one line says which plans may be built now, and "samhliða" when there are more than one.
2. Each plan that may be built says "Má byggja núna" and has "Afrita prompt" at the right of its box. A press copies the plan's own prompt and the button says "Afritað". A plan that waits says what it waits for and has no button.
3. The hint beside "Halda áfram" names the plan it copies, "Afritar prompt fyrir Plan ...". When a plan may be built, it names the first one that carries a prompt and the button copies that prompt. When none may be built but a plan that is building carries a prompt, it names that building plan. Only when neither exists it reads "Afritar samhengisprompt fyrir nýtt spjall." and the button copies the card's own prompt.

## Open items

1. From the Task 4 review: `plan add --status building` with `--needs` skips `guardStart`. The plan mandates it, and the spec promises the guard for `plan set` only. The hold half is now refused (final review F2), only the needs half remains.
2. From the Task 4 review, for the final review to triage: `plan set --status building` on a done plan skips the guard, because the plan keeps status done while the guard is read. Plan mandated.
3. From the Task 6 review, for the final review to triage: no component test renders `PlanList` (a plain card has no `.hg-plan-now` or `.hg-plan-order`, a waiting or held plan has no `.hg-plan-copy`). The Task 7 browser walk covers it.
4. Tasks 8 and 9 in metta2_new: the `/huginn` skill text, and the data move that gives the plans of "Kennsla: Áhættumat" their prompts and needs.
5. Final review M6: a closed or parked card still shows "Má byggja núna" and "Afrita prompt". Gate the order line, the order rows and the button on `isOpen` when this is picked up.
6. Final review M7: `plan set` answers the same line whatever was written. Add ", prompt skráð", ", prompt hreinsað" or ", stöðvað" to the answer.
7. Final review M8: `plansOf` in `cli/lib/mirror.mjs` breaks position ties by id, while the web and `listPlans` break them by `created_at` then id, so two plans on the same position can be listed in a different order in `item.md`.
