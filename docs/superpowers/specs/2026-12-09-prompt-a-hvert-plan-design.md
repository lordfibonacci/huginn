# Prompt á hvert plan: every plan carries its own build prompt and its place in the order

Status: written by Claude 2026-12-09 on Heimir's request, with the where and the how left to Claude ("hvort sem þetta er breyting í mettu eða huginn metur þú"). Not yet read by Heimir. Full profile (a migration).

## Intent

A card with several plans (Kennsla: Áhættumat has five, A to E) holds one prompt, "Prompt fyrir næsta skref", for the plan that is next. The prompts of the other plans and the table of what may be built together live in a Markdown file in the repo (`...-prompts.md`), and every build session ends by reading a rule in that file ("Næsta plan") and writing the next prompt onto the card, because the trigger of migration 0009 clears it when a plan goes done.

Heimir builds two plans side by side whenever the planner says he may. Today he copies the first prompt from the card and digs the second one out of a file, and the card does not say which plans may run together. He asked on 2026-12-09 for two things in Huginn: the "Halda áfram" prompt of every plan, not only the next one, and which plans may be built in parallel.

## Goals

- Every plan of a card can carry its own build prompt, written by the planning session.
- Every plan can name the plans of the same card that must be done before it starts.
- The card says, from the data, which plans may be built now and whether that is more than one, and each such plan has a button that copies its prompt.
- A plan can be stopped with a reason, so a build that shows a later plan must change first can keep that plan from being started with its old prompt.
- A build session that finishes a plan writes no prompt for the next one. The "Næsta plan" rule and the prompts file are no longer needed.
- "Halda áfram" keeps working by habit: it copies the prompt of the plan that is next, and a spent prompt left on the card can never win over it.

## Non goals

- No change to the triggers that move a card when a plan moves (0008, 0009, 0018).
- No editing of a prompt or of the order on the web. The planning session writes both with the CLI.
- No limit on how many plans may run at once. The planner writes the order, the board shows it.
- No warning in `sync` about a plan without a prompt on a card that does not use the order. Old plans have none.
- Nothing for the project `fastaust`, which has no plans.

## Anti goals

- Two plans that must not be built together must never both show "Má byggja núna".
- A plan that is stopped, waits for another plan or has no prompt must never offer a prompt or stand in the line of what may be built now.
- A prompt write must not turn a card unread or write a history line.
- `item.md` must not grow by the prompts: a session opened from a card reads that file every time.

## Approaches

1. A prompt and a list of needed plans on the plan row (picked). `hg_plans.prompt` and `hg_plans.needs`. One rule, "a plan may be built when it is not started and every plan it needs is done", gives both answers: which prompt to copy now and what may run in parallel. "Never together" is written as an order: the later plan needs the earlier one. It is exact (a plan waits only for the plans it names), and the board can compute everything it shows.
2. A round number on the plan (1, 2, 3). Plans of one round run together and a round opens when the earlier rounds are done. Simpler to read, but coarser: a plan that needs one of two earlier plans waits for both, and a plan added later to a finished round has no honest number. Rejected.
3. No change to Huginn: keep the prompts file and upload it to the card (it is there today as a file). It is what Heimir is asking to get away from: the prompts are a click and a scroll away and the build session still has to write the next prompt. Rejected.
4. Keep the prompts on the card as a list (`hg_items.next_prompts jsonb`). The 0009 trigger would have to learn which entry is spent, and the order would still be prose. Rejected.

## Design

### Data (migration 0023, additive)

- `hg_plans.prompt text`, nullable. The whole build prompt of the plan, as the prompt template of the `/huginn` skill writes it. An empty or blank prompt is stored as `null`.
- `hg_plans.needs uuid[] not null default '{}'`. Ids of plans of the same card that must be `done` before this plan starts.
- `hg_plans.hold text`, nullable. The reason a plan that is not started must not start yet (at most 80 characters, one line). A blank hold is `null`.
- No trigger changes. `hg_log_event` logs a plan only on insert and on a status change, so a prompt, needs or hold write logs nothing and nothing turns unread. `hg_touch_updated_at` moves the plan's `updated_at`, as it does for every plan update.
- Both columns ride the existing `select *` of `loadBoard` (web and CLI) and the realtime rows.

### The rule (pure, one copy on each side)

`src/vinnubord/lib/planOrder.ts`, copied to `cli/lib/planOrder.mjs` and pinned by `cli/lib/parity.test.mjs`.

- `planStates(plans)` takes the plans of one card and returns, per plan, one of: `done`, `building`, `held` (status `todo` with a hold, whatever it needs) with the reason, `open` (status `todo` and every needed plan is done), `waiting` (status `todo` and at least one needed plan is not done) with the names of the plans it waits for, in card order.
- An id in `needs` that is not among the card's plans counts as done (the plan was deleted).
- `openPlans(plans)` is the `open` ones in card order (`position`, then `created_at`, then `id`).
- `nextPlan(plans)`: the first `open` plan that has a prompt, else the first `building` plan that has a prompt, else none.
- `orderLine(plans)`: the line above the list, or none: `one`, `many` or `beside` with the short names of the open plans that have a prompt. An open plan without a prompt is never in the line.
- `planShort(name)`: the name the lines use for a plan, the text before the first colon or comma ("Plan A: aðgangur áhorfenda" is "Plan A", "Plan B2b, gamla fallið" is "Plan B2b"), the whole name when it has neither. `joinNames` writes "A", "A og B", "A, B og C".
- `usesOrder(plans)`: at least one plan of the card has a prompt, a needs entry or a hold.
- `needsProblem(planId, needs, plans)`: the reason a needs list is refused, or none: an id that is not a plan of the same card, the plan itself, or a cycle.

The planner's contract, written in the skill: plans with no order between them may be built in parallel, so every pair that must not run together gets an order.

### The web

The Staða tab of a card, top to bottom as today: Hvar erum við, Handtök, Næsta skref, Halda áfram, Plön.

The plan list (`PlanList`):

```
Plön
Má byggja núna, samhliða: Plan A og Plan B.

Plan A: aðgangur áhorfenda                  Ekki byrjað
  docs/superpowers/plans/...-2a-adgangur.md          [afrita]
  Má byggja núna                        [ Afrita prompt ]

Plan C: skúffa, listi og litir              Ekki byrjað
  docs/superpowers/plans/...-2c-skuffa-listi-litir.md [afrita]
  Bíður: Plan B
```

- One line above the list, only when a plan is open: "Má byggja núna: Plan C." for one, "Má byggja núna, samhliða: Plan A og Plan B." for two or more. When a plan is building and another is open the line reads "Má byggja núna, samhliða því sem er í byggingu: Plan C."
- A row gets one new line under the path. `open` with a prompt: "Má byggja núna". `open` without a prompt: "Prompt vantar". `waiting`: "Bíður: Plan B og Plan C". `held`: "Stöðvað: Fable lota uppfærir planið fyrst" (the reason as written). `building` and `done`: no state line, the pill says it.
- The button "Afrita prompt" stands on that line for an `open` or a `building` plan that has a prompt. A `waiting`, `held` or `done` plan has no button. The button copies the same text "Halda áfram" would build with that prompt (the card's two head lines, a blank line, the prompt) and reads "Afritað" for 1.5 s, like "Halda áfram".
- A card "uses the order" when at least one of its plans has a prompt, a needs entry or a hold. Only such a card gets the line above the list and the state lines. Every other card looks exactly as it does today, so old cards stay quiet.

"Halda áfram" (`ResumeButton`, `buildContinuationPrompt`):

- With a `nextPlan`: its prompt, whatever the card holds. The grey hint beside the button then reads "Afritar prompt fyrir Plan C." instead of "Afritar samhengisprompt fyrir nýtt spjall."
- Without one and with `next_prompt` on the card: as today.
- Without either: as today, the head lines only.

Why the plan wins: the 0009 trigger clears the card's prompt only when the finished plan moves the card. A plan that goes done beside a building one leaves the card alone, so on a card with two sessions running a spent prompt stays on the card. The prompt of the card keeps its own copy icon in the block "Næsta skref", so nothing is out of reach.

### The CLI

- `plan add <item> --name ".." [--path ..] [--status ..] [--prompt-file <skrá>] [--needs <pid,pid>] [--hold "ástæða"]`.
- `plan set <pid> [--status ..] [--name ".."] [--path ..] [--prompt-file <skrá>] [--needs <pid,pid>|none] [--hold "ástæða"|none] [--force]`. At least one flag. `--prompt-file` on an empty file clears the prompt, `--needs none` clears the list, `--hold none` lifts the hold.
- `plan set <pid> --status building` is refused for a plan that waits for another plan or is stopped, with one line that says which, unless `--force` is given. A build session that was started too early or with the wrong prompt stops at its first command. Every other status write behaves as today.
- `sync` warns about an open card that uses the order and has an open plan without a prompt.
- `plan prompt <pid>` prints the stored prompt and nothing else, exit code 1 with "Planið ber ekkert prompt." when there is none.
- `--needs` takes short or whole ids. It is refused, with one line, for an id that is no plan of the same card, for the plan itself and for a cycle.
- The mirror, `item.md`: every plan block there (the plans that are not done) gains `- Auðkenni: <8 stafir>`. On a card that uses the order, and only there: under `## Plön` the same line the web shows ("Má byggja núna, samhliða: ..."), a todo plan gains `- Röð: má byggja núna`, `- Röð: bíður Plan B og Plan C` or `- Stöðvað: <ástæða>` (a building plan has no such line), and a plan gains `- Prompt: skráð, huginn plan prompt <8 stafir>` when it has a prompt and `- Prompt: vantar` when it is open without one. `saga.md` is unchanged. The prompt text is never in `item.md` or `saga.md`. `pull --json` carries both columns as it carries every column.
- `cli/README.md` documents the three commands and the two lines of the mirror.

### The skill and the planner's habit (metta2_new, `.claude/skills/huginn/SKILL.md`)

Section "Þegar plan er skrifað":

- Every plan is registered first (`plan add --json`, to get the ids the prompts name), then gets its prompt and its order: `huginn plan set <pid> --prompt-file <skrá> --needs <pid,pid>`.
- The order rule in one paragraph: a plan needs every plan whose code it builds on and every plan it must not be built beside, and plans with no order between them may be built in parallel.
- `item set --status ready --next-step "..."` stays. `--next-prompt-file` is no longer written for a build: the prompt is on the plan.
- No prompts file in the repo and no "Næsta plan" section. The prompt template loses nothing but the sentence a planner added by hand about writing the next prompt.
- The planning session still tells Heimir in its last message which plans may be built together. It reads that from the needs it wrote.

Session close, item 5: the next plan's prompt is on the plan, so the session writes no prompt. A build session never changes the plan or the prompt of another plan. When the build showed that a later plan must change before it is built (a function got another name, a ruling moved work, a task was dropped), the session stops that plan with `plan set <pid> --hold "Fable lota uppfærir planið fyrst"` and writes in the next step what must change and where it is written down. The Fable session that updates the plan writes a new prompt if one is needed and lifts the hold with `--hold none`. A next step or a prompt on the card that names the finished plan is cleared by the session when the trigger left it (a plan that went done beside a building one).

### Data to move when it is built

Two live cards have plans that are not started (2026-12-09): Kennsla: Áhættumat (45e5863b: C, D, E, with A and B building) and Vörumóttaka: viðbætur (2934a63f: B2b). The build's last task writes, with the new commands:

- Áhættumat: the prompt of every plan that is not done, from `docs/superpowers/plans/2026-12-09-ahaettumat-umferd-tvo-prompts.md` in metta2_new, without the closing sentence about "Næsta plan". Needs: C needs A and B (its own prompt says it may be built beside no other plan of the round). D needs B and C. E needs B and C. D and E then open together, after A, B and C, which keeps the two sessions at a time the planner asked for. The card's own next step and prompt are cleared in the same task.
- Vörumóttaka: viðbætur, plan B2b: no prompt exists and the card's next step says a Fable session updates the plan first, so the plan gets the hold "Fable lota uppfærir planið fyrst, sjá næsta skref spjaldsins".
- The prompts file of Áhættumat gets one line at its top saying Huginn holds the prompts now. Sessions of plans A and B that still follow its "Næsta plan" rule and write a prompt onto the card do no harm: the plan's own prompt wins in "Halda áfram".

## Claude's calls (not asked)

- The order is "needs", not rounds (approach 1 over 2).
- A waiting plan has no copy button, so a plan that must wait cannot be started by one click.
- "Halda áfram" copies the next plan's prompt before the card's own and says so in its hint.
- The lines name a plan by the text before its first colon or comma.
- `plan set` also takes `--name` and `--path`, which it did not before.
- The prompt text stays out of the mirror. A session that needs it runs `plan prompt`.
- A plan is stopped with a reason (`hold`) in place of a rule that a build session rewrites the next prompt. Heimir asked on 2026-12-09 whether dropping the "Næsta plan" rule can confuse: this is the answer, with the refusal of `--status building` and "Prompt vantar".
- No cap on parallel sessions in the data. "Mest tvær byggingarlotur í einu á vélinni" stays a habit of the planner, who can write it as an order.

## Left to the builder

- Class names and tokens of the two new lines, inside the existing `.hg-plan` block and the token list at the top of `vinnubord.css`.
- Whether the copy button reuses `CopyButton` with a label or the `useCopy` of `ResumeButton`.
