# Spjall F1: the thread in the action reader. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Heimir and Árni can write in an action without closing it: a question to Claude or a plain note, read as a chat timeline in the reader, and the actions they have asked in stay visible in a folded group of "Hjá þér núna".

**Architecture:** A new component, `ActionThread`, sits at the end of the reading column of `ActionReader`, above the fixed answer area. It shows the action's messages with the chat bubbles the card chat already has and a field with two buttons. Who waits on whom comes from `lib/thread.ts` (plan E1); this plan stores one row per message and computes nothing else. `MinePanel` gains one folded group from `mineAsked`.

**Tech Stack:** React, TypeScript, vitest, the `--hg-*` tokens in `src/vinnubord/vinnubord.css`, i18n through `en.json` and `npm run translate`.

**Spec:** `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md`, section 8. Huginn card `03a9bf9a` on the board `metta`. This is plan F1 of five. It needs plan E1 on main to start, and Tasks 1 to 3 may be built while plans E2 and G are still open. Task 4 (the walk) needs plan E2 on main, because it answers with `comment reply`. The merge waits until plan G (the `/huginn` skill in metta2_new) is done on the card, so that sessions know how to answer before anyone can ask.

## Global Constraints

- Icelandic strings in this plan are verbatim (spec section 8). English strings are given too and may be polished.
- New strings: add the key to `en.json`, run `npm run translate`, then set the Icelandic value in `is.json` to the one given here wherever the generated one differs (keys in `is.json` are in alphabetical order), and commit both files.
- No coloured left rails and no tinted bordered boxes. No raw pixel values in rules: every size is a `--hg-*` token.
- The reader's answer area stays fixed at the bottom and works at all times: an owner can answer or tick an action while a question is pending.
- A closed action shows its thread and no field.
- Verification in a browser runs on the worktree's own preview (`npm run build && npm run preview`, port 4173) signed in as the smoke user from `.env`, which is the Claude service user, on one scratch card created for the plan and dropped at its end. Never write in a real action of Heimir or Árni while testing.
- No em dashes and no hyphen dashes as punctuation, in code comments, docs and commit messages.
- Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer for the model that wrote the commit.
- Build in a worktree: `git worktree add .superpowers/wt/spjall-f1 -b spjall-f1` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Thread rows and the write | `src/vinnubord/lib/chat.ts`, `chat.test.ts`, `src/vinnubord/lib/api.ts` | S |
| 1b. A question survives a reopen | `src/vinnubord/lib/thread.ts`, `thread.test.ts`, `cli/lib/thread.mjs` | S |
| 2. The thread in the reader | `src/vinnubord/components/panel/ActionThread.tsx` (new), `ActionReader.tsx`, `src/vinnubord/components/ItemPanel.tsx`, `MinePanel.tsx` (two props), `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | L |
| 3. The group "Spurt, bíður Claude" | `src/vinnubord/components/MinePanel.tsx`, `en.json`, `is.json` | S |
| 4. The walk and docs | `CLAUDE.md`, `docs/progress/28-spjall-f1.md` (new) | S |

Task 2 is L by file count and cannot be split: the reader's two new required props break both of its callers in the same commit, and the styles and strings are used only by the new component, so a reviewer cannot judge any of them alone.

Not a small task (a shared component on two routes of the panel). Full profile: a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 and 1b on Sonnet, Tasks 2 and 3 on Opus, Task 4 on Opus (it walks the preview). Reviews of Tasks 1 to 3 on Opus.

## Review Focus

1. A double click on "Spyrja Claude" must not write two questions. Check: both buttons are disabled while a send is on its way (Task 2 Step 3, walked in Task 4).
2. A draft must survive a realtime refetch and a failed send. Check: the draft is the component's own state and is cleared only after a send that went through, and only if it still equals what was sent.
3. Text typed by a person must never be read as markup. Check: bodies go through `linkParts` and React escapes the rest, as in `ChatTab`.
4. On a phone the field must not sit under the fixed answer area or the keyboard with no way to reach the buttons. Check: the field is in the scrolling column and is scrolled into view after a send and on focus (walked at 390 by 844 in Task 4, and on a real phone by Heimir).
5. A message of 4000 characters without a space must wrap inside its bubble. Check: walked in Task 4.

---

### Task 1: Thread rows and the write

**Files:**
- Modify: `src/vinnubord/lib/chat.ts`, `src/vinnubord/lib/chat.test.ts`
- Modify: `src/vinnubord/lib/api.ts`

**Interfaces:**
- Produces: the `message` member of `ChatRow` gains `asks: boolean`; `threadRows(thread: Comment[], participants: Participant[], viewerId: string): ChatRow[]` from `chat.ts`; `addActionComment(input: { projectId: string; itemId: string; actionId: string; body: string; asks: boolean }): Promise<void>` from `api.ts`.

- [ ] **Step 1: Write the failing tests** in `chat.test.ts` (the file's own factories; a comment needs `action_id: 'a'`):

  - "threadRows: day rows, who and no new row": three messages in a thread, by the viewer, by another person and by the service user, the last one on the next local day. Rows are `day`, `message` (who `me`), `message` (who `them`), `day`, `message` (who `claude`); no row has type `new`.
  - "threadRows marks a question by a person, not one by the service user": a message with `asks: true` by a person has `asks: true` on its row; a message with `asks: true` by the service user has `asks: false`; a note has `asks: false`.
  - "threadRows keeps the order it is given": it does not sort (the caller passes a thread from `threadsByAction`).
  - "chatRows rows carry asks false": every `message` row of `chatRows` has `asks: false`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/chat.test.ts`.

- [ ] **Step 3: `chat.ts`.** Add `asks: boolean` to the `message` member of `ChatRow`. Move the loop of `chatRows` (day rows, the one `new` row, the message rows) into one local function that both exports call; `chatRows` passes its sorted card chat and its `fresh`, and sets `asks: false`; `threadRows` passes the thread as given, a `fresh` that is always false, and sets `asks` to `c.asks && !author.is_service` (false when the author is not a participant).

- [ ] **Step 4: `api.ts`.** After `addComment`:

```ts
// A message in the thread of an action. asks is true for a question to the
// service user ("Spyrja Claude"), false for a note. The database puts the row
// on the action's card (0019), item_id is sent for the realtime filter.
export async function addActionComment(input: {
  projectId: string
  itemId: string
  actionId: string
  body: string
  asks: boolean
}): Promise<void> {
  const userId = await currentUserId()
  const { error } = await supabase.from('hg_comments').insert({
    project_id: input.projectId,
    item_id: input.itemId,
    action_id: input.actionId,
    body: input.body,
    asks: input.asks,
    user_id: userId,
  })
  if (error) fail('Gat ekki vistað skilaboðin.', error)
}
```

- [ ] **Step 5: Run.** `npx vitest run src/vinnubord/lib` and `npx tsc -b`. Expected: green.

- [ ] **Step 6: Commit.** `git commit -am "feat(vinnubord): thread rows and the write of a message in an action"`

Verification set: the two commands of Step 5. Nothing else.

---

### Task 1b: A question survives a reopen

Added 2026-12-07 after plan E1 was built: Heimir answered no to the action "Má ósvöruð spurning falla niður þegar handtak er opnað aftur?". Plan E1 built the rule that an action closed and opened again starts clean, which drops a question Claude had not answered. It must not: a question is never lost. The old reply mark still must not light again after a reopen. Spec section 6, "Opnað aftur", and decision 12.14.

**Files:**
- Modify: `src/vinnubord/lib/thread.ts`, `src/vinnubord/lib/thread.test.ts`, `cli/lib/thread.mjs`

**Interfaces:**
- Produces: `pendingAsks` and `askOf` look at the whole thread, whatever `reopened_at` is. `replyOf` keeps the cutoff for the mark. No signature changes.

- [ ] **Step 1: Change the test first.** In `thread.test.ts`, the test "messages before reopened_at do not count" is replaced by:

```ts
  it('a reopen keeps an unanswered question and does not light an old reply again', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T08:00:00+00:00' })
    const r = msg(C, { created_at: '2026-12-07T08:30:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    // asked before the close, never answered: it is Claude's again
    expect(ids(askOf(reopened, [q], C))).toEqual([q.id])
    // asked and answered before the close: nothing pending, and no mark
    expect(askOf(reopened, [q, r], C)).toEqual([])
    expect(replyOf(reopened, [q, r], C)).toBeNull()
    // asked again after the reopen, then answered: the mark is back
    const q2 = msg(H, { asks: true, created_at: '2026-12-07T09:30:00+00:00' })
    expect(ids(askOf(reopened, [q, r, q2], C))).toEqual([q2.id])
    const r2 = msg(C, { reply_to: q2.id, created_at: '2026-12-07T09:40:00+00:00' })
    expect(replyOf(reopened, [q, r, q2, r2], C)?.id).toBe(r2.id)
  })
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run src/vinnubord/lib/thread.test.ts`. Expected: the first assertion fails.

- [ ] **Step 3: `thread.ts` and `cli/lib/thread.mjs`, the same change in both.** In `pendingAsks` the loop runs over `thread`, not over `valid(action, thread)`; the `action` parameter stays in the signature (callers pass it) and is no longer read there. Its comment gains: `It looks at the whole thread: a question is never dropped by closing the action and opening it again (Heimir, 2026-12-07).` `replyOf` is not changed: it still reads `valid(action, thread)` for the mark and then asks `pendingAsks`. The comment above `valid` becomes: `The messages the reply mark looks at: the whole thread, or what was written after the action was last opened again, so an old answer does not light the mark a second time.`

- [ ] **Step 4: Run.** `npx vitest run` (the parity test of the thread rules runs both copies on a reopened action, so it proves they still agree; if a test of `mine` pinned the old rule, change it to the new one and name it in the report) and `npx tsc -b`.

- [ ] **Step 5: Commit.** `git commit -am "fix(vinnubord): an unanswered question survives closing and reopening the action"`

Verification set: the two commands of Step 4. Nothing else.

---

### Task 2: The thread in the reader

**Files:**
- Create: `src/vinnubord/components/panel/ActionThread.tsx`
- Modify: `src/vinnubord/components/panel/ActionReader.tsx`, `src/vinnubord/components/ItemPanel.tsx`, `src/vinnubord/components/MinePanel.tsx`
- Modify: `src/vinnubord/vinnubord.css`, `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/is.json`

**Interfaces:**
- Consumes: `threadRows`, `addActionComment` (Task 1); `threadsByAction`, `askOf`, `serviceIdOf`, `THREAD_MAX` from `lib/thread.ts` (plan E1).
- Produces: `ActionThread`; `ActionReader` gains the required props `comments: Comment[]` and `viewerId: string`.

- [ ] **Step 1: The strings.** In `en.json`, under `vinnubord.panel.act`, add the keys below, run `npm run translate`, and set the Icelandic values in `is.json` to the right hand column:

| Key | English | Icelandic (verbatim) |
| --- | --- | --- |
| `askedState` | `Asked, waiting on Claude` | `Spurt, bíður Claude` |
| `threadAsk` | `Ask Claude` | `Spyrja Claude` |
| `threadAsked` | `The question is with Claude. The action comes back to your list when he has answered.` | `Spurningin er hjá Claude. Handtakið kemur aftur á listann þinn þegar hann hefur svarað.` |
| `threadHead` | `Chat about the action` | `Spjall um handtakið` |
| `threadNote` | `Save note` | `Vista athugasemd` |
| `threadPlaceholder` | `Question or note` | `Spurning eða athugasemd` |
| `threadQuestion` | `Question` | `Spurning` |

- [ ] **Step 2: The styles.** In `vinnubord.css`, in the token block of the reader (after `--hg-ar-closed-max`), add `--hg-ar-thread-gap: 12px;` and `--hg-ar-thread-chip-gap: 6px;`. After the `.hg-ar-closed` rule add:

```css
/* ---------- The thread of an action, in the reader ---------- */
.hg-ar-thread { max-width: var(--hg-ar-measure); }
.hg-ar-thread .hg-chat { margin: 0 0 var(--hg-ar-thread-gap); }
.hg-ar-thread .hg-msg-body { overflow-wrap: anywhere; white-space: pre-line; }
.hg-ar-thread .hg-msg-who .hg-kind { margin-left: var(--hg-ar-thread-chip-gap); }
.hg-ar-compose .hg-pn-error { margin: 0 0 var(--hg-ar-answer-gap); }
.hg-ar-asked { margin: var(--hg-ar-answer-gap) 0 0; color: var(--hg-ink-3); font-size: var(--hg-pn-small-size); }
```

and extend the selectors of the two existing rules `.hg-ar-answer textarea { ... }` and `.hg-ar-answer textarea:focus { ... }` to `.hg-ar-answer textarea, .hg-ar-compose textarea` and `.hg-ar-answer textarea:focus, .hg-ar-compose textarea:focus`, so the field of the thread looks like the note field of the answer. Change no declaration in them.

- [ ] **Step 3: `ActionThread.tsx`.** One component:

```tsx
type Props = {
  action: Action
  item: Item
  thread: Comment[] // the messages of the action, in time order
  participants: Participant[]
  viewerId: string
  waiting: boolean // the action waits on Claude now
}
export function ActionThread({ action, item, thread, participants, viewerId, waiting }: Props)
```

What it renders, top to bottom, inside `<section className="hg-ar-thread">`:

  - Nothing at all (return `null`) when the action is closed (`action.done_at !== null`) and the thread is empty.
  - `<div className="hg-ar-label">` with `vinnubord.panel.act.threadHead`.
  - When the thread is not empty, `<div className="hg-chat">` with the rows of `threadRows(thread, participants, viewerId)`, in the markup `ChatTab` uses: a `day` row is `<div className="hg-chat-day">{formatDay(row.at)}</div>`; a message is `<div className={\`hg-msg hg-msg-${row.who}\`}>` with `<div className="hg-msg-body">` (the body through `linkParts`, links with `target="_blank" rel="noopener noreferrer"`) and `<div className="hg-msg-who">` holding the name (`vinnubord.chat.you` for the viewer), `, ` and `formatTime(row.at)` when there is a stamp, and, when `row.asks`, `<span className="hg-kind hg-kind-text">` with `vinnubord.panel.act.threadQuestion`.
  - The button `threadAsk` is rendered only when the project has a service user (`serviceIdOf(participants) !== null`): without one nobody could answer, and the action would leave its owner's list for good. The note button stays.
  - When the action is open, `<div className="hg-ar-compose">`: the error of the last send (`<p className="hg-pn-error" role="alert">`), a `textarea` (`rows={2}`, `maxLength={THREAD_MAX}`, placeholder and `aria-label` `threadPlaceholder`), and `<div className="hg-ar-btns">` with two buttons: `hg-btn hg-btn-primary`, label `threadAsk`, sends with `asks: true`; `hg-btn`, label `threadNote`, sends with `asks: false`.
  - When the action is open and `waiting`, `<p className="hg-ar-asked">` with `threadAsked`, under the buttons.

  Behaviour:
  - The draft is the component's own state. A send calls `addActionComment({ projectId: item.project_id, itemId: item.id, actionId: action.id, body: draft.trim(), asks })` through `useAsyncAction`. Both buttons and the field are disabled while it is on its way, and both buttons are disabled while the trimmed draft is empty.
  - After a send that went through, the draft is cleared only if it still equals what was sent (the rule of `CommentBox`), and the compose block is scrolled into view with `scrollIntoView({ block: 'nearest' })`. The field does the same on focus.
  - Enter is always a new line. Nothing but the two buttons sends.
  - The message itself shows when the board refetches (realtime on `hg_comments`); the component adds no row of its own.

- [ ] **Step 4: `ActionReader.tsx`.** Add the props `comments: Comment[]` and `viewerId: string`. Compute `const serviceId = serviceIdOf(participants)`, `const thread = useMemo(() => threadsByAction(comments).get(action.id) ?? [], [comments, action.id])` and `const waiting = askOf(action, thread, serviceId).length > 0`. In `where`, between the closed case and the snooze case: `waiting ? act('askedState')`. Render `<ActionThread action={action} item={item} thread={thread} participants={participants} viewerId={viewerId} waiting={waiting} />` as the last child of `.hg-ar-body`, after the payload block. Nothing in the answer area changes.

- [ ] **Step 5: The callers.** In `ItemPanel.tsx` and in `MinePanel.tsx`, the `<ActionReader ... />` gains `comments={data.comments}` and `viewerId={viewerId}`.

- [ ] **Step 6: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 7: Commit.** `git add` the new file, then `git commit -am "feat(vinnubord): the thread of an action in the reader, ask Claude or save a note"`

Verification set: the two commands of Step 6. The browser walk is Task 4.

---

### Task 3: The group "Spurt, bíður Claude"

**Files:**
- Modify: `src/vinnubord/components/MinePanel.tsx`, `en.json`, `is.json`

**Interfaces:**
- Consumes: `mineAsked(board, userId)` from `lib/mine.ts` (plan E1).

- [ ] **Step 1: The strings.** Under `vinnubord.mine` in `en.json`: `asked`: `Asked, waiting on Claude ({{count}})` and `askedSet`: `asked {{when}}`. Run `npm run translate` and set in `is.json`: `asked`: `Spurt, bíður Claude ({{count}})`, `askedSet`: `spurt {{when}}`. Change `vinnubord.mine.lead` to, English: `What only you can answer or do. Asked, snoozed and done are folded below.`, Icelandic: `Það sem þú einn getur svarað eða gert. Spurt, frestað og afgreitt er brotið saman neðst.`

- [ ] **Step 2: The group.** In `MinePanel`, `const asked = mineAsked(data, viewerId)`, and a folded group in the list body, after the main list and before the "Frestað" group, shown only when `asked` is not empty:

```tsx
<details className="hg-details">
  <summary>{t('vinnubord.mine.asked', { count: asked.length })}</summary>
  <ul className="hg-pn-list">{asked.map(askedRow)}</ul>
</details>
```

`askedRow` is a quiet `Row` like `snoozedRow`: key `asked:<action id>`, title `actionParts(action).title`, a click opens the reader on the action (`onRead({ kind: 'action', id })`), and the meta is, in this order and joined with ` · `: `t('vinnubord.mine.askedSet', { when: formatStampShort(asks[0].created_at) })` (left out when the stamp is null), the card title, and, when `isSnoozed(action.snoozed_until, day.today)`, `<span className="hg-back-day">` with `vinnubord.panel.act.backOn` and `snoozeDay(action.snoozed_until)`.

The number in the head of the list and on the top bar button is not changed: both count `mineNow`.

- [ ] **Step 3: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 4: Commit.** `git commit -am "feat(vinnubord): asked actions in their own folded group of the mine list"`

Verification set: the two commands of Step 3. The browser walk is Task 4.

---

### Task 4: The walk and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/28-spjall-f1.md`

- [ ] **Step 1: The scratch card.** With the CLI from the worktree (`--project metta`): `item create --title "Prófanir: spjall í handtaki" --status waiting --waiting-on C --json`, and on it three actions for the service user (`--owner C`): a `check` titled `Senda prófpóst úr Workspace hólfinu` with a two sentence body, a `yesno` titled `Má þetta standa?`, and a `check` titled `Lokað handtak` that is then closed with `action done`. The preview is signed in as the service user, so a person's messages are seeded with the Supabase MCP `execute_sql` on project `czdjxtsjgughimlazdmu` (confirm the ref with `list_projects`), with Heimir's `user_id` read from `hg_participants` (`short = 'H'`, project `metta`):

```sql
insert into hg_comments (project_id, action_id, body, user_id, asks)
values ('<project id>', '<id of the first action>', 'Á ég að senda úr hallo@ eða mínu eigin?', '<user id of H>', true);
```

- [ ] **Step 2: Walk it** on the preview at 1440 by 900 and at 390 by 844, on `/p/metta`, with the scratch card open:
  1. The first action's reader shows "Spjall um handtakið", the question as a bubble on the left with Heimir's name, the time and the chip "Spurning", the field and the two buttons, the line "Spurningin er hjá Claude ..." under them, and the bar reads "Spurt, bíður Claude".
  2. Type a note and press "Vista athugasemd": the note appears as the viewer's own bubble without a chip, the field is empty, and the bar still reads "Spurt, bíður Claude".
  3. Answer from the worktree: `node cli/huginn.mjs comment reply <action id> --project metta --to <id of the seeded question> --body "Úr hallo@, því það er hólfið sem viðtakandinn þekkir."`. Without a reload the answer appears as Claude's bubble, the line under the buttons is gone and the bar reads "Handtak 1 af 2" again.
  4. Press "Spyrja Claude" twice in quick succession with a text of 4000 characters without a space: exactly one bubble appears, it wraps inside the column, and the field does not accept a 4001st character.
  5. The `yesno` action: the field and the answer area are both usable; answer Já and the reader shows the answer, the thread without a field.
  6. The closed action: no "Spjall um handtakið" at all (its thread is empty).
  7. "Hjá þér núna": seed a question in the `yesno` action after reopening it ("Breyta svari"), and the group "Spurt, bíður Claude (n)" is in the list, folded, above "Frestað"; a row opens the reader. As the viewer is the service user, the asked action also shows as a line of the main list: that is right for this viewer only.
  8. At 390 by 844: with the field focused the two buttons can be reached by scrolling the column, and the answer area is still at the bottom.
  Take a screenshot of step 1 and of step 3 at each width into `.playwright-mcp/shots/` and name them in the report. Then drop the card: `item set <id> --project metta --status dropped --force`.

- [ ] **Step 3: `CLAUDE.md`.** In "Current state", after the Spjall E2 bullet:

  ```markdown
  - Spjall F1 (2026-12): the thread of an action in the reader, no migration. `ActionThread` shows the action's messages as chat bubbles under the text, with one field and two buttons: "Spyrja Claude" writes a question (`asks`), "Vista athugasemd" a note. While a question waits the bar reads "Spurt, bíður Claude" and the action sits in the folded group "Spurt, bíður Claude" of "Hjá þér núna" instead of the list. A closed action shows its thread without a field. See `docs/progress/28-spjall-f1.md`.
  ```

  Add `docs/progress/28-spjall-f1.md` to the sentence that starts "Open items are listed in". In "Key Patterns", in the bullet "Who owes an answer in an action is computed from its thread", replace the sentence about `reopened_at` with: `After a reopen (reopened_at) an old answer does not light the "Claude svaraði" mark again, but an unanswered question stays with Claude: pendingAsks reads the whole thread.` In "Folder structure", add `ActionThread` beside `ActionReader` in the `components/panel/` comment.

- [ ] **Step 4: `docs/progress/28-spjall-f1.md`**, in the shape of `docs/progress/24-nuna-b.md`: what was built, reviews (filled in by the controller), what Heimir checks (the list in "Huginn writes" below), open items.

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): spjall F1, the thread in the reader"` after `git add docs/progress/28-spjall-f1.md`.

Verification set: the walk of Step 2 on `/p/metta` at the two widths. Nothing else.

---

## Merge

Only when plan G is done on the card (`node cli/huginn.mjs pull --project metta --json`, the plan named "Plan G" has status `done`): if it is not, push the branch, write the summary and stop. After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main` (if another plan merged meanwhile and files conflict, both changes stand and the conflicted files are reviewed again), `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Vercel deploys main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/28-spjall-f1.md --project metta --repo-path docs/progress/28-spjall-f1.md --note "Spjall F1: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, and one action on Heimir, written before the plan goes to done:

  `action add 03a9bf9a --project metta --owner H --kind text --title "Hvað þarf að laga í spjalli í handtaki?" --body "$(cat <file>)" --advice "Spurðu í þessu handtaki sjálfu, þá sést öll leiðin: spurningin fer til Claude og næsta lota svarar hér."` with this body in the file:

  ```text
  Nú er hægt að skrifa í handtak án þess að loka því. Opnaðu handtak á huginn.pro og skrifaðu í reitinn undir Spjall um handtakið. Spyrja Claude sendir handtakið til Claude og það fer af listanum Hjá þér núna í hópinn Spurt, bíður Claude. Vista athugasemd skilur eftir línu og handtakið er kyrrt hjá þér. Prófaðu líka í símanum hvort lyklaborðið hylur hnappana tvo.
  ```

- Then `plan set <plan id> --project metta --status done`, and last the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-07-spjall-prompts.md`.
