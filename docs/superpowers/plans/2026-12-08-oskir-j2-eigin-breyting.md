# Óskir J2: an own change shows at once. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the viewer answers, snoozes, moves or writes something, the screen shows it as soon as the database has taken it, instead of 2 to 7 seconds later.

**Architecture:** Every write in `lib/api.ts` that the panels use asks for the written row back and announces it on a small in page bus. `useBoardData` lays announced rows into the board it holds and keeps them until a load that began after the write holds them itself, so a load already on its way cannot blink the change back. A write whose trigger can move the card reads the card row straight after and announces both rows together. The whole board fetch stays as it is and confirms; one rule in it changes: a finished load is used when it is newer than the last one used, even if a newer one has started.

**Tech Stack:** TypeScript, React, vitest, Playwright (one measuring script).

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, section 5.3. Huginn card `03a9bf9a` on the board `metta`. Plan J2 of six. **Needs plan J1 on main:** `changeAnswer` and `moveAction` in `lib/api.ts` and the edit form in `ActionReader.tsx` come from it. J5 and J6 follow this plan. J3 and J4 can be built beside it.

**Corrected 2026-12-08 against main after J1, J3 and J4 (ruling R7 of plan J1).** J1 built `changeAnswer(id, answer, onReopened)` and the reader states `reopened` and `reopenedHere` (ruling R1 of plan J1): both stay, see Task 3 Step 4. The three details the final review of J1 handed to this plan (ruling R5 of plan J1) are covered like this: the old answer no longer shows after a new one is sent and a moved action leaves the list at once because the writes announce their rows (Task 3), and the edit form now ends when the row reads open (Task 5, new). The walk and the docs are Task 6.

## Global Constraints

- No migration, no CLI change.
- The screen never shows a change the database refused: a row is announced only after its write returned without an error.
- The trigger rules are not copied into the web. What a trigger did to the card is read from the database.
- The signatures of the write functions in `lib/api.ts` do not change (`Promise<void>`; `changeAnswer` keeps its optional third argument `onReopened`), so no caller changes for the announcing. The one caller this plan edits is `ActionReader.tsx`, in Task 5 only.
- The reader keeps `reopened` and `reopenedHere` and the call `changeAnswer(action.id, value, () => setReopened(true))` (ruling R1 of plan J1). No CSS and no layout change in the reader: "Hætta við" on its own line on a 390 px phone (ruling R6 of plan J1) stays as it is and stays listed as open.
- `loadBoard` and the realtime channel logic of `useBoardData` (connect, heal, wake) are not touched. Only `reload`, the two places that void older requests, and one new subscription change.
- Pure logic lives in `src/vinnubord/lib/` with a vitest file beside it. Test files import from `vitest` explicitly.
- No new UI string. Error texts in `api.ts` are hard coded Icelandic like the ones beside them.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j2 -b oskir-j2` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. The measuring script and the baseline | `scripts/hg-timing.mjs` (new), `package.json` | M |
| 2. The rules | `src/vinnubord/lib/localWrites.ts` (new), `localWrites.test.ts` (new), `writeBus.ts` (new), `writeBus.test.ts` (new), `realtime.ts`, `realtime.test.ts` | M |
| 3. The writes announce their rows | `src/vinnubord/lib/api.ts` | M |
| 4. The hook | `src/vinnubord/hooks/useBoardData.ts` | S |
| 5. The edit form ends when the row reads open | `src/vinnubord/lib/actionEdit.ts`, `actionEdit.test.ts`, `src/vinnubord/components/panel/ActionReader.tsx` | S |
| 6. The walk, the second measurement and docs | `CLAUDE.md`, `docs/progress/NN-oskir-j2.md` (new); the walk script is scratch under `.superpowers/` and is not committed | M |

Task 2 counts six files and is not split: three small pure units with their tests, under 120 lines together, and Tasks 3 and 4 need all three.

Full profile (the hook every page of the board reads): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 2 and 5 on Sonnet (signatures, code and tests are in the plan). Tasks 1, 3, 4 and 6 on Opus. Reviews on Opus.

## Review Focus

1. A load that was already on its way when the viewer answered must not put the old state back. Test: `localWrites.test.ts` "a write made after the load began is laid over it".
2. After a person's answer on their last action, the card must not show as "bíður þín" in Hjá þér núna. Test: `localWrites.test.ts` "an answered action and its moved card leave no line for the owner".
3. A row that the next load also brings must not show twice. Test: `localWrites.test.ts` "a row already in the list is replaced".
4. A load of the project the viewer just left must not paint over the new project. Test: `realtime.test.ts` "a load of an earlier project is never taken"; the reviewer of Task 4 reads the two places that set `voidRef`.
5. A changed answer must never put the open action on the board between its two writes: no extra line in Hjá þér núna, no rise of the number on its button, no open row on the card. The reader itself shows the ordinary answer form, locked, for the moment of the second write (`reopenedHere`, ruling R1 of plan J1): that is expected. Check: the reviewer of Task 3 reads `changeAnswer` and confirms the reopen is announced only in the `catch`; walked in Task 6 Step 1 item 2.
6. A write that fails shows nothing and says why. Check: the reviewer of Task 3 confirms every `announce` comes after the error check.
7. Someone else's change must still arrive as before. Check: the walk, Task 6 Step 1 item 5.
8. Ruling R1 of plan J1 holds: once the reopen of a changed answer has landed, "Hætta við" is gone and the typed text is kept, also when the second write fails. Test: `actionEdit.test.ts` "the reopen landed here: the open form takes over while the row still reads closed"; walked in Task 6 Step 1 item 8.
9. Ruling R5 of plan J1: the edit form never offers "Hætta við" over a row that reads open. Test: `actionEdit.test.ts` "a row that reads open ends the edit form"; walked in Task 6 Step 1 item 9.

---

### Task 1: The measuring script and the baseline

**Files:**
- Create: `scripts/hg-timing.mjs`
- Modify: `package.json`

**Interfaces:**
- Produces: `npm run timing:hg`, which prints two lines, `answer ms: ...` and `snooze ms: ...`.

- [ ] **Step 1: Write `scripts/hg-timing.mjs`.** It signs in and injects the session the way `scripts/hg-shots.mjs` does (the same `.env` keys, the same `init` of the session key and `huginn.lang`, without the frame recorder), and makes and removes its own data the way `scripts/hg-smoke.mjs` does. `SITE` defaults to `http://localhost:4173`.
  - Setup with supabase-js as the smoke user, in project `metta`: one item `{ title: 'Prófanir: tímamæling', status: 'waiting', waiting_on: me, created_by: me }` and five actions on it, `{ kind: 'text', title: 'Tímamæling N', body: 'Tímamæling.', owner: me }` for N 1 to 5.
  - Chromium headless, viewport 1440 by 900, `goto(SITE + '/p/metta')`, wait for `.hg-mine-btn`.
  - Count board loads: every request whose url contains `/rest/v1/hg_rulings` is one load started (`loadBoard` reads that list once per page of it and nothing else does; divide by the number of such requests the first load made).
  - The list button toggles (`onToggleMine`), and opening a card from the reader closes the list. So "open the list" below always means: click `.hg-mine-btn` only when it does not carry the class `hg-on`. The row labels are exact (`getByRole('button', { name: 'Opna Tímamæling N', exact: true })`): the list of the smoke user holds other lines too. A new browser context has no stored list choices, so the group "Bíður þín" is open and the filter shows everything.
  - Answer, for N 1 to 3: open the list, click the row with the label `Opna Tímamæling N`, fill the textarea with the placeholder `Skrifaðu svarið hér` with `svar`, take the time, click `Senda svar`, wait for `.hg-ar-closed` to be visible, take the time. Then wait 6 seconds, read the load count for that window, and click `Til baka í listann`.
  - Snooze, for N 4 and 5: open the list, open the row `Opna Tímamæling N` from it, click the card's name in the reader's meta row (`.hg-ar-meta button`) to open the card, click the row `Opna Tímamæling N` on the Staða tab, click `Fresta`, take the time, click `Á morgun`, wait for a `summary` whose text starts with `Frestað (` and ends with the count of actions snoozed so far, take the time, wait 6 seconds and read the load count.
  - Print `answer ms: a, b, c (loads started: x, y, z)` and `snooze ms: d, e (loads started: v, w)`.
  - In a `finally`: delete the item (`sb.from('hg_items').delete().eq('id', id).select('id')`, a leak is reported like in the smoke script), close the browser, sign out.

- [ ] **Step 2: `package.json`**, after `shots:hg`: `"timing:hg": "node scripts/hg-timing.mjs"`.

- [ ] **Step 3: Baseline.** `npm run build && npm run preview` in one terminal, `npm run timing:hg` in another, twice. Put both outputs in the task report: they are the "before" of the progress doc.

- [ ] **Step 4: Commit.** `git commit -m "test(vinnubord): a script that times a click to the updated screen"` after `git add scripts/hg-timing.mjs package.json`.

Verification set: `npm run timing:hg` against the preview on port 4173, two runs that both print two lines and leave no item behind. Nothing else.

---

### Task 2: The rules

**Files:**
- Create: `src/vinnubord/lib/localWrites.ts`, `localWrites.test.ts`, `src/vinnubord/lib/writeBus.ts`, `writeBus.test.ts`
- Modify: `src/vinnubord/lib/realtime.ts`, `realtime.test.ts`

**Interfaces:**
- Produces, from `lib/localWrites.ts`:

```ts
export type LocalRow =
  | { list: 'items'; row: Item }
  | { list: 'actions'; row: Action }
  | { list: 'comments'; row: Comment }
  | { list: 'questions'; row: Question }
// Rows of one write, and when its answer came (epoch ms).
export type LocalWrite = { rows: LocalRow[]; at: number }
export type WriteBoard = Pick<BoardData, 'items' | 'actions' | 'comments' | 'questions'>

// Each row replaces the row with its id in its list, or is added at the end.
// The board object is returned as it is when rows is empty; untouched lists keep their identity.
export function applyRows<B extends WriteBoard>(board: B, rows: LocalRow[]): B
// The writes a finished load cannot be trusted to hold: those answered at or after the load began.
export function keepWrites(writes: LocalWrite[], loadBeganAt: number): LocalWrite[]
// applyRows for every write, oldest first.
export function applyWrites<B extends WriteBoard>(board: B, writes: LocalWrite[]): B
export function rowsOfProject(rows: LocalRow[], projectId: string): LocalRow[]
```

- From `lib/writeBus.ts`: `announce(rows: LocalRow[]): void` and `onWrite(listener: (rows: LocalRow[]) => void): () => void` (the returned function removes the listener). An empty `rows` calls nobody.
- From `lib/realtime.ts`: `takesLoad(request: number, lastApplied: number, voidUpTo: number): boolean`, true when `request > voidUpTo && request > lastApplied`.

- [ ] **Step 1: The failing tests.**

  `localWrites.test.ts` (small literal rows cast to the types; a board of one item, two actions, one comment, one question):
  - "a row already in the list is replaced": `applyRows` with an action row of an existing id and `done_at` set: the list has the same length, that row is the new one, the other action is the same object, and `board.items === result.items`.
  - "a new row is added at the end": a comment with an unknown id: `comments` is one longer and ends with it.
  - "no rows returns the board itself": `applyRows(board, []) === board`.
  - "a write made after the load began is laid over it": `keepWrites([{ rows, at: 1000 }], 900)` keeps it, and `applyWrites(loaded, kept)` has the written action in place of the loaded one.
  - "a write the load began after is dropped": `keepWrites([{ rows, at: 1000 }], 1001)` is `[]`. For `at: 1000` and `loadBeganAt: 1000` it is kept.
  - "two writes of one row end with the later": `applyWrites` with the same action id at 1000 (snoozed) and 1100 (woken) gives the woken row.
  - "an answered action and its moved card leave no line for the owner": a board where the item is `waiting` on Heimir with his one open action; `applyRows` with the action closed (`done_at`, `done_by` Heimir) and the item row with `waiting_on` the service user; `mineNow(result, heimir, today)` is `[]`. With only the action row applied it has one line of kind `item`, which is the flicker this plan removes.
  - "rows of another project are left out": `rowsOfProject` with two rows of projects `p1` and `p2` and `'p1'` returns the first only.

  `writeBus.test.ts`:
  - "a listener hears a write and stops when removed": `onWrite`, `announce([row])` calls it once with the rows; after the returned function, `announce` calls nobody.
  - "an empty write is not announced".
  - "two listeners both hear it".

  `realtime.test.ts`, a new `describe('takesLoad')`:
  - "a newer load is taken": `takesLoad(5, 3, 0)` is true.
  - "a load older than the one used is left": `takesLoad(3, 5, 0)` is false, and `takesLoad(5, 5, 0)` is false.
  - "a load of an earlier project is never taken": `takesLoad(4, 0, 4)` is false, `takesLoad(5, 0, 4)` is true.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/localWrites.test.ts src/vinnubord/lib/writeBus.test.ts src/vinnubord/lib/realtime.test.ts`.

- [ ] **Step 3: Implement** the three to the signatures and tests. `writeBus.ts` holds one module level `Set` of listeners and nothing else; it imports only the type `LocalRow`. `localWrites.ts` starts with the comment `// Rows this browser wrote, laid into the board it holds until a load that began after the write brings them itself.`

- [ ] **Step 4: Run.** The command of Step 2, then `npm run build`. Both green.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): rules for rows a browser wrote itself"` after `git add` of the six files.

Verification set: the two commands of Step 4. Nothing else.

---

### Task 3: The writes announce their rows

**Files:**
- Modify: `src/vinnubord/lib/api.ts`

**Interfaces:**
- Consumes: `announce` from `lib/writeBus.ts`, `LocalRow` from `lib/localWrites.ts`.
- Produces: no signature changes. After this task every function in the table announces its row after a successful write.

- [ ] **Step 1: Two helpers**, above `updateItem`:

```ts
// The card of a write whose trigger may have moved it (an answer hands it to the service
// user, 0003 and 0018; a new owner takes it along, 0021). Read, never computed here. A
// failed read is no error: the refetch brings the card.
async function cardRow(itemId: string): Promise<LocalRow[]> {
  const { data } = await supabase.from('hg_items').select('*').eq('id', itemId).maybeSingle()
  return data ? [{ list: 'items', row: data as Item }] : []
}

const CLOSED_ALREADY = 'Handtakið er þegar afgreitt.'
```

- [ ] **Step 2: The action's done state as two silent writes**, so `changeAnswer` can chain them without showing the open action in between. `writeActionDone(id: string, done: boolean): Promise<Action | null>` is today's `markActionDone` update with `.select('*')`, returning the first row or null. `writeAnswer(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<Action>` is today's `answerAction` update with `.select('*')`; no row back is `fail(CLOSED_ALREADY, null)`. Neither announces.

- [ ] **Step 3: Every function of this table** asks for the row with `.select('*')` (an insert with `.select('*').single()`), checks the error as today, then announces. "Card" means `...(await cardRow(row.item_id))` goes into the same `announce` call, after the row.

| Function | Announces | No row back |
| --- | --- | --- |
| `markActionDone(id, done)` | the action from `writeActionDone`; with the card when `done` is true | nothing announced, no error (as today) |
| `answerAction` | the action from `writeAnswer`, with the card | the error of `writeAnswer` |
| `changeAnswer` | see Step 4 | |
| `snoozeAction` | the action | `fail(CLOSED_ALREADY, null)` |
| `wakeAction` | the action | nothing announced, no error |
| `moveAction` | the action, with the card (its `.select('id')` becomes `.select('*')`) | its error as today, with the text from `CLOSED_ALREADY` in place of the literal |
| `snoozeItem`, `wakeItem`, `updateItem` | the item | nothing announced, no error |
| `addComment`, `addActionComment` | the comment | the insert's error |
| `answerQuestion` | the question, with the card (a question row has `item_id`) | nothing announced, no error |

- [ ] **Step 4: `changeAnswer`**, verbatim. It replaces the function J1 wrote (`await markActionDone(id, false)`, `onReopened?.()`, `await answerAction(id, answer)`), signature unchanged. The comment block above it stays and gets one sentence at its end: `Neither write is announced on its own: the board never shows the action open in between, only the new answer, or the open action when the second write failed.`

```ts
export async function changeAnswer(
  id: string,
  answer: { answer?: 'yes' | 'no'; text?: string },
  onReopened?: () => void,
): Promise<void> {
  const reopened = await writeActionDone(id, false)
  // Told only when the reopen changed a row: then the old answer is gone (0019b).
  if (reopened) onReopened?.()
  let row: Action
  try {
    row = await writeAnswer(id, answer)
  } catch (e) {
    // The action is open now and the screen must say so: the caller keeps the typed text.
    if (reopened) announce([{ list: 'actions', row: reopened }])
    throw e
  }
  announce([{ list: 'actions', row }, ...(await cardRow(row.item_id))])
}
```

  `onReopened` is called before the second write, as J1 does, so the reader's `reopened` is set when that write fails. It is skipped when the reopen changed no row (the action is gone): the old answer was not cleared then, the second write fails with `CLOSED_ALREADY`, and the edit form stands.

- [ ] **Step 5: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 6: Commit.** `git commit -am "feat(vinnubord): the panel's writes return and announce their rows"`.

Verification set: the two commands of Step 5. Nothing else.

---

### Task 4: The hook

**Files:**
- Modify: `src/vinnubord/hooks/useBoardData.ts`

**Interfaces:**
- Consumes: `applyRows`, `applyWrites`, `keepWrites`, `rowsOfProject`, `LocalWrite` from `lib/localWrites.ts`; `onWrite` from `lib/writeBus.ts`; `takesLoad` from `lib/realtime.ts`.
- Produces: the same return value. `data` now changes on an announced write of this project without a fetch.

- [ ] **Step 1: The refs and `reload`.** Beside `requestRef`:

```ts
  // The newest request whose result was used, and the last request of an earlier project
  // or mount. A finished load is used when it is newer than both (takesLoad), also while
  // a newer one is on its way: one change sends several realtime events, and a load that
  // every later event threw away is what made the board slow to follow.
  const appliedRef = useRef(0)
  const voidRef = useRef(0)
  // Rows this browser wrote and shows already, kept until a load that began after them
  // holds them.
  const writesRef = useRef<LocalWrite[]>([])
```

  `reload` becomes:

```ts
  const reload = useCallback(async () => {
    if (!projectId) return
    const request = ++requestRef.current
    const began = Date.now()
    loadAtRef.current = began
    try {
      const board = await loadBoard(projectId)
      if (!takesLoad(request, appliedRef.current, voidRef.current)) return
      appliedRef.current = request
      writesRef.current = keepWrites(writesRef.current, began)
      setData(applyWrites(board, writesRef.current))
      setError(null)
      setLoading(false)
    } catch (e) {
      // Only the newest request of this project reports a failure.
      if (request !== requestRef.current || request <= voidRef.current) return
      // A failed load counts as no load, so the next wake tries again.
      loadAtRef.current = 0
      setError(e instanceof Error ? e.message : String(e))
      setLoading(false)
    }
  }, [projectId])
```

- [ ] **Step 2: The effect.**
  - At its top, with `setData(null)`: `writesRef.current = []`.
  - The two places that void older requests today with `requestRef.current++` (the branch without a project, and the cleanup) become `voidRef.current = requestRef.current`.
  - After `void reload()`:

```ts
    // A write of this browser shows at once; the load that follows confirms it.
    const offWrite = onWrite((rows) => {
      const mine = rowsOfProject(rows, projectId)
      if (mine.length === 0) return
      writesRef.current = [...writesRef.current, { rows: mine, at: Date.now() }]
      setData((d) => (d ? applyRows(d, mine) : d))
    })
```

  - In the cleanup: `offWrite()`.

- [ ] **Step 3: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 4: Commit.** `git commit -am "feat(vinnubord): an own write shows at once, and a finished load is never thrown away for a newer one"`.

Verification set: the two commands of Step 3. The browser walk is Task 6. Nothing else.

---

### Task 5: The edit form ends when the row reads open

Ruling R5 of plan J1. Today the edit form of "Breyta svari" ends only when the reader was told that its own reopen landed (`reopened`). If the row turns open some other way (the reopen reached the database but its answer never reached the browser, or another tab's failed change left it open), the form keeps "Hætta við" and "Svarið var ..." over an answer the database no longer holds. After Tasks 3 and 4 the row in `data` is what the reader can trust, so the form reads it.

**Files:**
- Modify: `src/vinnubord/lib/actionEdit.ts`, `src/vinnubord/lib/actionEdit.test.ts`, `src/vinnubord/components/panel/ActionReader.tsx`

**Interfaces:**
- Produces, from `lib/actionEdit.ts`:

```ts
// Where an edit of a closed answer stands. 'form': the edit form over the closed row, with
// the old answer and "Hætta við". 'open': the edit goes on but the old answer is gone (the
// reopen landed here, or the row reads open), so the ordinary open form holds the typed
// text and a plain send finishes it. 'none': no edit, or the action was cancelled.
export type EditStage = 'form' | 'open' | 'none'
export function editStage(
  editing: boolean,
  reopened: boolean,
  action: Pick<Action, 'done_at' | 'cancelled'>,
): EditStage {
  if (!editing || action.cancelled) return 'none'
  return !reopened && action.done_at !== null ? 'form' : 'open'
}
```

- [ ] **Step 1: The failing tests.** In `actionEdit.test.ts`, a new `describe('editStage')` (add `editStage` to the import), with `const shut = { done_at: '2026-12-08T10:00:00Z', cancelled: false }` and `const open = { done_at: null, cancelled: false }`:
  - "no edit is none": `editStage(false, false, shut)` and `editStage(false, true, open)` are `'none'`.
  - "an edit over a closed row is the form": `editStage(true, false, shut)` is `'form'`.
  - "the reopen landed here: the open form takes over while the row still reads closed": `editStage(true, true, shut)` is `'open'`, and `editStage(true, true, open)` is `'open'`.
  - "a row that reads open ends the edit form": `editStage(true, false, open)` is `'open'`.
  - "a cancelled action has no edit": `editStage(true, false, { done_at: '2026-12-08T10:00:00Z', cancelled: true })` and `editStage(true, true, { done_at: null, cancelled: true })` are `'none'`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/actionEdit.test.ts`.

- [ ] **Step 3: Implement `editStage`** in `lib/actionEdit.ts`, verbatim from Interfaces, after `answerDraft`. The first line comment of the file becomes `// What the reader's answer area starts from when a closed action is edited, where that edit stands, and who an open action can be handed to.`

- [ ] **Step 4: `ActionReader.tsx`**, three places and nothing else. Add `editStage` to the import from `'../../lib/actionEdit'`.

  The line `const editForm = editing && !reopened && !action.cancelled` becomes:

```ts
  // The edit form stands only over a row that reads closed (editStage): a row that reads
  // open has no old answer left to go back to, whoever opened it.
  const stage = editStage(editing, reopened, action)
  const editForm = stage === 'form'
```

  The comment and the line of `reopenedHere` (`// After the reopen has landed ...` down to `const reopenedHere = editing && reopened && !action.cancelled`) become:

```ts
  // The edit goes on but its form has ended: the reopen landed here and the row still
  // reads closed until the second write answers, or the row reads open. Neither the
  // closed view nor the snooze area of a snoozed card may hide the typed text, which a
  // plain send must be able to finish.
  const reopenedHere = stage === 'open'
```

  The comment above `const [sent, setSent] = useState(false)` becomes:

```ts
  // A sent answer keeps the controls locked until the action shows closed, so the empty
  // form is never live in between. The write announces its row, so that is at once.
```

  `startEdit`, `cancelEdit`, `answer`, the `[closed]` effect and the three branches of `answerArea` are not touched: `answer` already sends a plain `answerAction` when `editForm` is false, and the effect already keeps the fields while `editing` is true.

- [ ] **Step 5: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 6: Commit.** `git commit -am "fix(vinnubord): the edit form of a changed answer ends when the row reads open"`.

Verification set: the two commands of Step 5. The browser walk is Task 6. Nothing else.

---

### Task 6: The walk, the second measurement and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/NN-oskir-j2.md` (the next free number in `docs/progress/` at build time)

- [ ] **Step 1: Walk it** on the worktree's preview (`npm run build && npm run preview`, port 4173, signed in as the smoke user) at 1440 by 900 and 390 by 844, on one scratch card: `node cli/huginn.mjs item create --project metta --title "Prófanir: eigin breyting J2" --status waiting --waiting-on C --json`, with two `text`, one `yesno` and two `check` actions owned by C (`action add <item id> --project metta --owner C --kind ... --title "..." --body "..."`). Items 1 to 9 run at 1440 by 900; the phone viewport repeats items 1 to 3 on the second `text` and the second `check` action. The walk runs as a headless Playwright script under `.superpowers/` (gitignored, not committed) that signs in the way `scripts/hg-timing.mjs` does and takes a screenshot per item: items 8 and 9 need its request routing. "At once" means the state is read within 300 ms of the click's write returning, before any board load has finished.
  1. Answer the `text` action in the reader: the closed view is there without a wait, and the number on "Hjá þér núna" drops in the same moment.
  2. "Breyta svari" on it, a new text, "Senda svar": the closed view shows the new text at once (ruling R5 of plan J1: the old answer is not seen after the send). The number on "Hjá þér núna" is read every 50 ms from the click until the closed view shows the new text and never rises, and the card's Staða tab never lists the action as open. The reader itself shows the ordinary answer form, locked, for the moment of the second write: that is expected.
  3. Tick a `check` action on the card's Staða tab, then untick it: the row moves to the folded done group and back without a wait.
  4. Write a message in the card's chat and a note in an action's thread: each bubble is there when the field clears. "Fresta spjaldi", "Eftir viku": the tab reads `Frestað til` at once; "Taka upp núna" brings the two buttons back at once.
  5. Someone else: with the page open, run `node cli/huginn.mjs comment add <id> --project metta --body "Prófun J2 úr tólinu"` in a terminal. The message shows within a few seconds, with no reload.
  6. Switch to the project fastaust in the top bar and back: each board is its own, the dot reads Lifandi, and no card of the other project shows at any moment. Open the settings page and go back: the same.
  7. Stop the network in the browser (offline), answer the `yesno` action: an error shows under the answer area and the action stays open. Go online: answering works.
  8. The second write of a changed answer fails (ruling R1 of plan J1 under the new writes). On the answered `text` action of item 2: "Breyta svari", type `Annað svar`. Route `**/rest/v1/hg_actions*` in the script so the second `PATCH` it sees is aborted (`route.abort()`) and every other request continues. "Senda svar". At once: the error shows in the answer area, the ordinary answer form stands with `Annað svar` still in the field, "Fresta" and "Færa á" are there, "Hætta við" and the line "Svarið var" are not, the bar does not read the closed state, and the number on "Hjá þér núna" is one higher (the action is open again, announced from the `catch`). Remove the route, "Senda svar": the closed view reads `Annað svar` and the number drops back.
  9. The reopen lands but its answer never reaches the browser (ruling R5 of plan J1). "Breyta svari" on the same action, type `Þriðja svar`. Route `**/rest/v1/hg_actions*` so the first `PATCH` is sent on and its response thrown away (`await route.fetch()`, then `route.abort()`), every other request continues. "Senda svar": the error shows, and when the load that follows has landed (a few seconds) the reader shows the ordinary answer form with `Þriðja svar` kept and without "Hætta við". Remove the route, "Senda svar": the closed view reads `Þriðja svar`.
  "Færa á" is not walked: a pick would put a scratch action on Heimir's or Árni's list. `moveAction` announces the same two rows as an answer (Task 3), and Heimir checks it (Step 4).
  Then drop the card: `node cli/huginn.mjs item set <id> --project metta --status dropped --force`.

- [ ] **Step 2: Measure again.** `npm run timing:hg` twice against the same preview. Both outputs go in the progress doc beside the baseline of Task 1.

- [ ] **Step 3: `CLAUDE.md`.**

  In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J2 (2026-12): an own change shows at once, no migration. The panel's writes in `lib/api.ts` return their row and announce it (`lib/writeBus.ts`); `useBoardData` lays it into the board and keeps it until a load that began after the write holds it (`lib/localWrites.ts`). A write whose trigger can move the card reads the card row and announces both together. A finished load is used when it is newer than the last one used (`takesLoad`). `npm run timing:hg` times a click to the updated screen. See `docs/progress/NN-oskir-j2.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in". In "Commands", after the `shots:hg` line: `npm run timing:hg  # times an answer and a snooze from the click to the updated screen, against SITE (default http://localhost:4173); makes and deletes its own scratch card in metta`. In "Folder structure", add `localWrites (rows this browser wrote, laid over a load), writeBus (announces a written row to the board hook)` to the `lib/` list after `realtime`.

  In "Key Patterns", at the end of the bullet "Realtime board data": `A finished load is used when it is newer than the last one used, also while a newer one is on its way (takesLoad in lib/realtime.ts); requests of an earlier project or mount are void (voidRef).` And a new bullet after it:

  ```markdown
  - **An own write shows at once.** A write the panels make (`answerAction`, `markActionDone`, `changeAnswer`, `snoozeAction`, `wakeAction`, `moveAction`, `snoozeItem`, `wakeItem`, `updateItem`, `addComment`, `addActionComment`, `answerQuestion`) asks for its row back and calls `announce` (`lib/writeBus.ts`) only after the write succeeded. `useBoardData` lays the row into `data` (`applyRows`) and keeps it with the time its answer came; a load that began before that time gets the row laid over its result, a load that began after it drops it (`keepWrites`). The rules of the triggers are never copied: a write whose trigger can move the card (an answer, a tick, a changed answer, a new owner, an answered question) reads the card row and announces both rows in one call. Events, unread marks and everything else a trigger writes arrive with the load. Known slip: a row someone else changed in the moment between an own write and a load that was already on its way shows the own, older row until the next load, a second or two. `changeAnswer` announces nothing for its reopen unless the second write fails, so the board never shows the action open between the two writes. A new write function that the panels call follows the same shape.
  ```

  In the bullet "An action is read and answered in its reader", after the sentence that ends ``(`reopenedHere` makes the closed and snoozed views yield to that form).``, add: ``The edit form also ends when the row itself reads open, whoever opened it (`editStage` in `lib/actionEdit.ts` gives 'form', 'open' or 'none' from `editing`, `reopened` and the row), so "Hætta við" is never offered over an answer the database no longer holds.`` In the same bullet, the sentence that starts "After a sent answer the reader keeps its controls locked" gets this at the end of its first clause, after "until the action shows closed": `, which is at once now that the write announces its row`.

- [ ] **Step 4: `docs/progress/NN-oskir-j2.md`**, in the shape of `docs/progress/30-bid-h1.md`, with a table of the four timing runs (before and after) and what Heimir checks: answer, snooze and write a message as himself, where a person's answer also moves the card to Claude, and say whether the wait is gone in his browser. Two more lines for him, from ruling R5 of plan J1: after "Breyta svari" and a new answer the new answer stands at once and the old one is not seen again, and an action handed on with "Færa á" leaves his list at once. Under Open, carried over from `docs/progress/32-oskir-j1.md`: "Hætta við" sits on its own line on a 390 px phone (ruling R6 of plan J1), and the reader's bar reads the closed state above the locked form for the moment of a changed answer's second write.

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): óskir J2, an own change shows at once"` after `git add docs/progress/NN-oskir-j2.md`.

Verification set: the walk of Step 1 and the two runs of Step 2. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/NN-oskir-j2.md --project metta --repo-path docs/progress/NN-oskir-j2.md --note "Óskir J2: hvað var byggt, mælingin fyrir og eftir og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- One action on Heimir, because only he can see a person's answer move the card: `action add 03a9bf9a --project metta --owner H --kind yesno --title "Er biðin eftir smelli horfin hjá þér?"` with a body of two sentences that says what to try (answer one action, snooze one, write one message) and that the answer decides whether the board fetch itself needs work.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
