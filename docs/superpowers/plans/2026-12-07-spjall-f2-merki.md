# Spjall F2: marks for asked and answered actions. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A glance at a row tells whether an action waits on Claude or Claude has answered it, a new message in an action marks its row as new, and the Saga tab says which action a message belongs to.

**Architecture:** Presentation only, over the rules of plan E1 (`askOf`, `replyOf`, the `reply` on a `mineNow` line). `ActionList` and `MinePanel` read the thread of each action; `history.ts` gains one pure function that picks the line of a comment. No migration, no new rule. The tone and the label of a card whose owner has asked everywhere ("Bíður Claude, spurt í handtaki") were built in plan E1.

**Tech Stack:** React, TypeScript, vitest, the `--hg-*` tokens, i18n through `en.json` and `npm run translate`.

**Spec:** `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md`, section 8 (Handtakalínan, Hjá þér núna, Spjaldið). Huginn card `03a9bf9a` on the board `metta`. This is plan F2 of five, the last one of the chat plans; it needs plan F1 on main.

## Global Constraints

- Icelandic strings in this plan are verbatim. New strings: add the key to `en.json`, run `npm run translate`, then set the Icelandic value in `is.json` to the one given here wherever the generated one differs, and commit both files.
- No coloured left rails and no tinted bordered boxes. No raw pixel values in rules.
- A row carries one chip: an asked action shows "Spurt" in place of its kind.
- Before Task 1, the controller checks that plan F1 built its Task 1b (added to that plan after its session had started): `grep -c "a reopen keeps an unanswered question" src/vinnubord/lib/thread.test.ts` must print `1`. If it prints `0`, build Task 1b of `docs/superpowers/plans/2026-12-07-spjall-f1-thradur-i-lesara.md` first, as its own reviewed task on this branch, and say so in the card summary.
- Verification in a browser runs on the worktree's own preview (`npm run build && npm run preview`, port 4173) signed in as the smoke user from `.env` (the Claude service user), on one scratch card created for the plan and dropped at its end. A person's messages are seeded with the Supabase MCP `execute_sql`, as in plan F1 Task 4 Step 1.
- No em dashes and no hyphen dashes as punctuation, in code comments, docs and commit messages.
- Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer for the model that wrote the commit.
- Build in a worktree: `git worktree add .superpowers/wt/spjall-f2 -b spjall-f2` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. The marks on rows | `src/vinnubord/components/panel/ActionList.tsx`, `StatusTab.tsx`, `src/vinnubord/components/MinePanel.tsx`, `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | M |
| 2. Saga names the action | `src/vinnubord/lib/history.ts`, `history.test.ts`, `src/vinnubord/components/panel/HistoryTab.tsx`, `src/vinnubord/components/ItemPanel.tsx`, `en.json`, `is.json` | M |
| 3. The walk and docs | `CLAUDE.md`, `docs/progress/29-spjall-f2.md` (new) | S |

Tasks 1 and 2 each touch six files, two of which are the locale files with two or three keys; neither can be split below that.

Full profile (a shared component of the panel): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 and 2 on Sonnet (the markup and the strings are in the plan), Task 3 on Opus (it walks the preview). Reviews of Tasks 1 and 2 on Opus.

## Review Focus

1. An asked action that is also snoozed sits in the folded "Frestað" group of the card, where rows have no chip: it must still say it is asked. Check: Task 1 Step 3, the snoozed meta.
2. The "Claude svaraði" mark must go when the owner asks again or closes the action, with no click needed. Check: it is computed from `replyOf`, never stored (walked in Task 3).
3. A message in an action whose action row is gone (not loaded, or deleted) must still render in Saga. Test: `history.test.ts` "a message whose action is not loaded".
4. A new message by someone else must mark the row as new only for the others, never for its writer. Check: it goes through the same `fresh` function as the rest of the panel.
5. The check box of a `check` row must keep working on an asked row. Check: walked in Task 3.

---

### Task 1: The marks on rows

**Files:**
- Modify: `src/vinnubord/components/panel/ActionList.tsx`, `src/vinnubord/components/panel/StatusTab.tsx`
- Modify: `src/vinnubord/components/MinePanel.tsx`
- Modify: `src/vinnubord/vinnubord.css`, `en.json`, `is.json`

**Interfaces:**
- Consumes: `threadsByAction`, `askOf`, `replyOf`, `serviceIdOf` from `lib/thread.ts`; `MineLine` with `reply` from `lib/mine.ts`.
- Produces: `ActionList` gains the required prop `comments: Comment[]`.

- [ ] **Step 1: The strings.** Under `vinnubord.panel.act` in `en.json`: `askedChip`: `Asked` and `replied`: `Claude answered {{when}}`. Run `npm run translate` and set in `is.json`: `askedChip`: `Spurt`, `replied`: `Claude svaraði {{when}}`.

- [ ] **Step 2: The style.** In `vinnubord.css`, after the `.hg-kind-check` rule: `.hg-kind-asked { color: var(--hg-lilac); }`.

- [ ] **Step 3: `ActionList.tsx`.** The component takes `comments: Comment[]` and computes once, with `useMemo`, `threads = threadsByAction(comments)` and `serviceId = serviceIdOf(participants)`. For each row it passes three new props to `ActionRow`: `asked` (`askOf(a, thread, serviceId).length > 0`), `reply` (`replyOf(a, thread, serviceId)`) and `threadNew` (`thread.some((c) => fresh(c.created_at, c.user_id))`), where `thread` is `threads.get(a.id) ?? []`.

  - `isNew` of an active row becomes `group === 'active' && (isActionFresh(a, fresh) || threadNew)`.
  - The chip of an active row: when `asked`, `<span className="hg-kind hg-kind-asked">` with `vinnubord.panel.act.askedChip`, in place of the kind chip.
  - `RowMeta`, active group: after the stamp and the "Komið aftur" part, when `reply` is not null, ` · ` and `<span className="hg-back-day">` with `vinnubord.panel.act.replied`, `when` being `formatStampShort(reply.created_at)` (the mark is left out when the stamp is null).
  - `RowMeta`, snoozed group: after the day and the reason, when `asked`, ` · ` and the text of `vinnubord.panel.act.askedChip`; when `reply` is not null, ` · ` and the `replied` text.
  - The closed group is not changed.

- [ ] **Step 4: `StatusTab.tsx`.** The `<ActionList ... />` gains `comments={data.comments}`.

- [ ] **Step 5: `MinePanel.tsx`.** In `row`, for a line with `l.kind === 'action'` and `l.reply` not null, the meta gains, after the "sett" part, ` · ` and `<span className="hg-back-day">` with `vinnubord.panel.act.replied` (`when` from `l.reply.created_at`, left out when null). In `snoozedRow`, when `replyOf(s.action, thread, serviceId)` is not null (`thread` from one `threadsByAction(data.comments)` computed at the top of the component, `serviceId` from `serviceIdOf(data.participants)`), the meta gains ` · ` and the same `replied` text after the reason: an answer does not wake a snoozed action, so the mark shows where the action is. Nothing else in the file changes.

- [ ] **Step 6: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 7: Commit.** `git commit -am "feat(vinnubord): asked and answered marks on action rows"`

Verification set: the two commands of Step 6. The browser walk is Task 3.

---

### Task 2: Saga names the action

**Files:**
- Modify: `src/vinnubord/lib/history.ts`, `src/vinnubord/lib/history.test.ts`
- Modify: `src/vinnubord/components/panel/HistoryTab.tsx`, `src/vinnubord/components/ItemPanel.tsx`
- Modify: `en.json`, `is.json`

**Interfaces:**
- Produces: `commentLine(comment: Comment, actions: Action[], serviceId: string | null): { key: 'commentAdded' | 'commentInAction' | 'askedInAction'; params: Record<string, string> }` from `history.ts`; `HistoryTab` gains the required prop `actions: Action[]`.

- [ ] **Step 1: The strings.** Under `vinnubord.history` in `en.json`: `commentInAction`: `wrote in the action {{title}}` and `askedInAction`: `asked Claude in the action {{title}}`. Run `npm run translate` and set in `is.json`: `commentInAction`: `skrifaði í handtaki, {{title}}`, `askedInAction`: `spurði Claude í handtaki, {{title}}`.

- [ ] **Step 2: Write the failing tests** in `history.test.ts` (the file's own factories; an action needs `id`, `title`, `body`, `advice`):

  - "a card chat message keeps its line": `commentLine` of a comment with `action_id: null` is `{ key: 'commentAdded', params: {} }`.
  - "a note in an action names the action": `action_id: 'a1'`, `asks: false`, the action titled `Senda prófpóst`: `{ key: 'commentInAction', params: { title: 'Senda prófpóst' } }`.
  - "a question by a person reads as asked": `asks: true`, written by a person: key `askedInAction`, the same params.
  - "asks by the service user is not a question": `asks: true`, written by the service user: key `commentInAction`.
  - "an old action without a title uses the heading cut from its body": the action has `title: null` and a two paragraph body: the title is `actionParts(action).title`.
  - "a message whose action is not loaded": `action_id: 'gone'`: `{ key: 'commentInAction', params: { title: '?' } }`.

- [ ] **Step 3: Run to see them fail.** `npx vitest run src/vinnubord/lib/history.test.ts`.

- [ ] **Step 4: `history.ts`.** Add `commentLine` with the signature above: `commentAdded` and no params when `comment.action_id` is null; otherwise the title is `actionParts(action).title` of the action with that id, or `'?'` when it is not in `actions`, and the key is `askedInAction` when `comment.asks` and `comment.user_id !== serviceId`, else `commentInAction`. `itemHistory` is not changed: a message in an action is already in the timeline, because it carries the item's id.

- [ ] **Step 5: `HistoryTab.tsx` and `ItemPanel.tsx`.** `HistoryTab` takes `actions: Action[]`; in `lineOf`, the comment branch becomes `const line = commentLine(entry.comment, actions, serviceId); return t(\`vinnubord.history.${line.key}\`, line.params)`, with `serviceId = serviceIdOf(participants)` computed once in the component and passed to `lineOf` with `actions`. `ItemPanel` passes `actions={data.actions}`.

- [ ] **Step 6: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 7: Commit.** `git commit -am "feat(vinnubord): Saga names the action a message was written in"`

Verification set: the two commands of Step 6. The browser walk is Task 3.

---

### Task 3: The walk and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/29-spjall-f2.md`

- [ ] **Step 1: The scratch card,** as in plan F1 Task 4 Step 1: a card `Prófanir: merki í handtökum` waiting on C with three actions for the service user: a `check` titled `Fyrsta`, a `check` titled `Önnur`, and a `check` titled `Þriðja` snoozed a week ahead. Seed with `execute_sql`, as Heimir: a question in `Fyrsta`; a question in `Önnur`; a question in `Þriðja`. Answer the one in `Önnur` with `node cli/huginn.mjs comment reply <action id> --project metta --to <question id> --body "Svar."`.

- [ ] **Step 2: Walk it** on the preview at 1440 by 900 and at 390 by 844:
  1. The Staða tab of the card: `Fyrsta` carries the chip "Spurt" and no kind chip, and its check box still ticks and unticks it. `Önnur` carries its kind chip and "Claude svaraði" with the day and time under the title. Under "Frestað (1)", `Þriðja` reads the day it comes back and "Spurt".
  2. Seed a second question in `Önnur`: without a reload "Claude svaraði" is gone and the chip reads "Spurt".
  3. The rows of `Fyrsta` and `Önnur` are marked new for this viewer (the seeded messages are Heimir's), and the mark is gone after the card has been closed and opened again.
  4. The Saga tab: the seeded questions read "Heimir spurði Claude í handtaki, Fyrsta" (and so on) with the question under it, and the reply reads "Claude skrifaði í handtaki, Önnur". The Spjall tab is empty and its dot is not lit.
  5. "Hjá þér núna": the line of an answered action carries "Claude svaraði" in its meta and stands first in the list (answer the second question in `Önnur` first).
  6. The card on the board, last, because it hands the scratch card to Heimir. With `execute_sql`: `update hg_actions set owner = '<user id of H>' where item_id = '<scratch card id>'`, then `update hg_items set waiting_on = '<user id of H>' where id = '<scratch card id>'`, and seed one more question in `Önnur` so that `Fyrsta` and `Önnur` both have a pending question (`Þriðja` is snoozed and asked). The card on the board is gold and reads "Bíður Claude, spurt í handtaki". Answer the question in `Fyrsta` with `comment reply`: the card turns lilac and reads "Bíður Heimir" again.
  Take a screenshot of step 1 and step 4 at each width into `.playwright-mcp/shots/` and name them in the report. Then drop the card: `item set <id> --project metta --status dropped --force`.

- [ ] **Step 3: `CLAUDE.md`.** In "Current state", after the Spjall F1 bullet:

  ```markdown
  - Spjall F2 (2026-12): marks for asked and answered actions, no migration. A row of an action that waits on Claude carries the chip "Spurt" in place of its kind, an answered one reads "Claude svaraði" with the time until its owner asks again or closes it, a new message in an action marks its row as new, and the Saga tab names the action a message was written in. See `docs/progress/29-spjall-f2.md`.
  ```

  Add `docs/progress/29-spjall-f2.md` to the sentence that starts "Open items are listed in".

- [ ] **Step 4: `docs/progress/29-spjall-f2.md`**, in the shape of `docs/progress/25-nuna-c.md`: what was built, reviews (filled in by the controller), what Heimir checks, open items.

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): spjall F2, marks for asked and answered actions"` after `git add docs/progress/29-spjall-f2.md`.

Verification set: the walk of Step 2 on `/p/metta` at the two widths. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Vercel deploys main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/29-spjall-f2.md --project metta --repo-path docs/progress/29-spjall-f2.md --note "Spjall F2: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Then by the section "Næsta plan" of `docs/superpowers/plans/2026-12-07-spjall-prompts.md`: the prompt for the next plan that is still todo, otherwise the closing of the card. In both cases shorten the section "Spjall í handtaki" of the card's description to two lines with the paths of the spec and the five progress docs (`item set 03a9bf9a --project metta --body-file <file>`, the file starts from the current body in `pull --json`).
