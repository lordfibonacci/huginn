# Óskir J1: the reader's answer area. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The snooze menu offers 3 and 10 days, "Breyta svari" keeps the old answer and writes nothing until a new one is sent, and an open action can be handed to another participant on the web, with the card following it.

**Architecture:** Three small changes in the answer area of `ActionReader`. The snooze days are two more entries in `snoozeChoices`. "Breyta svari" becomes a local edit mode over the closed action: the form opens filled from a pure draft rule, and sending is two existing writes in a row (reopen, answer), because the database freezes the answer of a closed action. "Færa á" is one update of `owner`, and a new trigger beside the answer trigger of 0018 moves the card's `waiting_on` when the old owner has nothing left on it.

**Tech Stack:** Postgres (Supabase, plpgsql), TypeScript, React, vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, sections 5.1, 5.2 and 5.10. Huginn card `03a9bf9a` on the board `metta`. Plan J1 of six. **J1 is first in the chain J1, J2, J5, J6:** those plans change `ActionReader.tsx` or `ActionThread.tsx` and the same functions of `api.ts`, one at a time. J3 and J4 can be built beside it. Every J plan adds keys to `en.json` and `is.json`, which a rebase merges.

## Global Constraints

- The migration is additive: no DROP, no DELETE. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0021_hg_action_owner_moved`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines it, stop and report BLOCKED. If `ls supabase/migrations` shows 0021 taken by another J plan, use the next free number in the file name, the apply name, the README line and the CLAUDE.md bullet.
- Touch only `hg_` objects.
- "Breyta svari" writes nothing until a new answer is sent. "Hætta við" leaves the database untouched.
- A local change is shown only after its write succeeded. Nothing in this plan patches board data by hand: the refetch brings the new state (plan J2 changes that later).
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here, commit both. The six new keys are hand written Icelandic and must not be retranslated.
- Rules in `vinnubord.css` read only `--hg-*` tokens. No coloured left rail and no tinted bordered box anywhere.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j1 -b oskir-j1` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0021, smoke scenario 19 | `supabase/migrations/0021_hg_action_owner_moved.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | M |
| 2. Snooze days | `src/vinnubord/lib/snooze.ts`, `snooze.test.ts`, `en.json`, `is.json` | S |
| 3. Breyta svari | `src/vinnubord/lib/actionEdit.ts` (new), `actionEdit.test.ts` (new), `src/vinnubord/lib/api.ts`, `src/vinnubord/components/panel/ActionReader.tsx`, `en.json`, `is.json` | M |
| 4. Færa á | `src/vinnubord/lib/actionEdit.ts`, `actionEdit.test.ts`, `src/vinnubord/lib/api.ts`, `src/vinnubord/components/panel/MoveMenu.tsx` (new), `ActionReader.tsx`, `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | M |
| 5. The walk and docs | `cli/README.md`, `CLAUDE.md`, `docs/progress/NN-oskir-j1.md` (new) | S |

Tasks 3 and 4 count six and eight files and are not split: each is one feature whose rule, write, markup and strings do not work apart, and each is under 90 changed lines. The three features share one verification place, the reader of one scratch card.

Full profile (a migration with a security definer trigger, a shared component of the panel): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1, 3 and 5 on Opus (a trigger, state logic in the reader, the walk). Tasks 2 and 4 on Sonnet (the code and the strings are in the plan). Reviews of Tasks 1 to 4 on Opus.

## Review Focus

1. "Hætta við" after "Breyta svari" must leave the answer in the database exactly as it was. Check: the walk, Task 5 Step 1 item 3, reads the row with `execute_sql`.
2. A `yesno` answered without a note must open the edit form with the note field closed and still say what the answer was. Test: `actionEdit.test.ts` "a yes without a note keeps the note closed".
3. If the second write of a changed answer fails, the typed text must still be in the field and a plain send must finish the job. No test can reach it: the reviewer of Task 3 reads the `answer` handler and the effect on `closed` for it.
4. Moving an action on a card that waits on someone outside Huginn must not wake the card. Test: smoke 19 step d.
5. The old owner still has an unanswered question on the card: the card must stay with them. Test: smoke 19 step c.
6. On a 390 px panel the answer row of a `yesno` action wraps: neither menu may open outside the panel. Check: the walk at 390 by 844, Task 5 Step 1 item 6.
7. The month choice is no longer the third entry: the clamp to the last day of a short month must still hold. Test: `snooze.test.ts` "the month choice clamps to the last day".

---

### Task 1: Migration 0021 and smoke scenario 19

**Files:**
- Create: `supabase/migrations/0021_hg_action_owner_moved.sql`
- Modify: `supabase/migrations/README.md`, `scripts/hg-smoke.mjs`

**Interfaces:**
- Produces: the trigger `hg_actions_owner_moved_trg`. After it, an update of `hg_actions.owner` on an open action may also change `hg_items.waiting_on` of its card.

- [ ] **Step 1: Write the migration**, verbatim:

```sql
-- 0021_hg_action_owner_moved
-- An open action handed to another participant takes its card along
-- (spec 2026-12-08-oskir-eftir-profun-design.md, 5.10). Additive only. It
-- stands beside hg_action_answered (0018) and reads the same project switch.

create or replace function hg_action_owner_moved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.owner is not distinct from old.owner or new.owner is null or new.done_at is not null then
    return null;
  end if;
  if not exists (select 1 from hg_projects p where p.id = new.project_id and p.answer_moves_item) then
    return null;
  end if;
  -- The old owner still has something of their own on the card.
  if exists (select 1 from hg_actions a
              where a.item_id = new.item_id and a.owner = old.owner and a.done_at is null) then
    return null;
  end if;
  if exists (select 1 from hg_questions q
              where q.item_id = new.item_id and q.asked_to = old.owner and q.answer is null) then
    return null;
  end if;
  -- A card snoozed by its own day is left alone: a change of waiting_on would
  -- clear the snooze and waits_for (hg_items_snooze).
  update hg_items
     set waiting_on = new.owner,
         updated_by = coalesce(auth.uid(), new.updated_by)
   where id = new.item_id
     and status = 'waiting'
     and waiting_on = old.owner
     and (snoozed_until is null or snoozed_until <= (now() at time zone 'utc')::date);
  return null;
end;
$$;
revoke execute on function hg_action_owner_moved() from public, anon, authenticated;

create trigger hg_actions_owner_moved_trg
  after update of owner on hg_actions
  for each row execute function hg_action_owner_moved();
```

- [ ] **Step 2: Apply it** with MCP `apply_migration`, then `execute_sql`: `select count(*) from pg_trigger where tgname = 'hg_actions_owner_moved_trg'` returns 1.

- [ ] **Step 3: `README.md`**, one line at the end of "Files":

```markdown
- 0021_hg_action_owner_moved: the trigger hg_actions_owner_moved_trg. When the owner of an open action changes and its card waits on the old owner, who has no other open action and no unanswered question on it, the card waits on the new owner. A card snoozed by its own day and a project without answer_moves_item are left alone.
```

- [ ] **Step 4: Smoke scenario 19.** `const TOTAL = 19`, and after scenario 18, in the same shape, `scenario = '19 owner move'`. Every item is inserted with `created_by: me` and pushed to `extraItems`; `heimir` and `arni` are the participants the script already reads. A reader of `status, waiting_on, snoozed_until, waits_for` on `hg_items` is used after each step.
  - a: insert `item19` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 19'`) and two actions `a19` and `b19` on it, both `owner: heimir.user_id`. Update `a19` with `{ owner: arni.user_id }`: `waiting_on === heimir.user_id` (Heimir still owns `b19`).
  - b: update `b19` with `{ owner: arni.user_id }`: `waiting_on === arni.user_id`, and the newest `item.status` event of `item19` has `data.waiting_on === arni.user_id` and `data.waiting_on_from === heimir.user_id`.
  - c: insert a question on `item19` with `asked_to: arni.user_id` (the columns scenario 1 uses), then update `a19` and `b19` with `{ owner: heimir.user_id }`: `waiting_on === arni.user_id` (Árni has an unanswered question).
  - d: insert `item19d` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 19 d'`) with one action owned by Heimir, update the item with `{ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }`, then the action with `{ owner: arni.user_id }`: `waiting_on === heimir.user_id`, `snoozed_until === '2099-01-01'`, `waits_for === 'Karen hjá Brynju'`.
  - e: insert `item19e` (`status: 'ready'`, title `'smoke 19 e'`) with one action owned by Heimir, update the action with `{ owner: arni.user_id }`: `status === 'ready'` and `waiting_on === null`.
  - f: insert `item19f` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 19 f'`) with one action owned by Heimir, close the action (`{ done_at: new Date().toISOString(), done_by: me }`, the service user's close moves nothing, scenario 16), then update it with `{ owner: arni.user_id }`: `waiting_on === heimir.user_id`.

- [ ] **Step 5: Run.** `npm run smoke:hg`. Expected last line: `ok 19/19`.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): migration 0021, a card follows an action to its new owner"` after `git add` of the three files.

Verification set: `npm run smoke:hg`. Nothing else.

---

### Task 2: Snooze days

**Files:**
- Modify: `src/vinnubord/lib/snooze.ts`, `src/vinnubord/lib/snooze.test.ts`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

**Interfaces:**
- Produces: `SnoozeChoice['key']` is `'tomorrow' | 'days3' | 'week' | 'days10' | 'month'`. `SnoozeMenu` maps the list and reads `vinnubord.panel.act.<key>`, so it needs no change.

- [ ] **Step 1: The failing test.** In `snooze.test.ts`, the body of `describe('snoozeChoices')` becomes:

```ts
  it('offers five days in order', () => {
    expect(snoozeChoices('2026-12-07')).toEqual([
      { key: 'tomorrow', until: '2026-12-08' },
      { key: 'days3', until: '2026-12-10' },
      { key: 'week', until: '2026-12-14' },
      { key: 'days10', until: '2026-12-17' },
      { key: 'month', until: '2027-01-07' },
    ])
  })
  it('the month choice clamps to the last day', () => {
    expect(snoozeChoices('2027-01-31').find((c) => c.key === 'month')?.until).toBe('2027-02-28')
  })
  it('the day choices roll over a year end', () => {
    expect(snoozeChoices('2026-12-29').map((c) => c.until)).toEqual(['2026-12-30', '2027-01-01', '2027-01-05', '2027-01-08', '2027-01-29'])
  })
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run src/vinnubord/lib/snooze.test.ts`.

- [ ] **Step 3: `snooze.ts`.**

```ts
export type SnoozeChoice = { key: 'tomorrow' | 'days3' | 'week' | 'days10' | 'month'; until: string }

export function snoozeChoices(today: string): SnoozeChoice[] {
  return [
    { key: 'tomorrow', until: addDays(today, 1) },
    { key: 'days3', until: addDays(today, 3) },
    { key: 'week', until: addDays(today, 7) },
    { key: 'days10', until: addDays(today, 10) },
    { key: 'month', until: nextMonth(today) },
  ]
}
```

- [ ] **Step 4: Strings**, in `vinnubord.panel.act`:

| Key | English | Icelandic |
| --- | --- | --- |
| `days3` | `In 3 days` | `Eftir 3 daga` |
| `days10` | `In 10 days` | `Eftir 10 daga` |

- [ ] **Step 5: Run.** `npx vitest run src/vinnubord/lib/snooze.test.ts` and `npm run build`. Both green.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): snooze for 3 and 10 days"` after `git add` of the four files.

Verification set: the two commands of Step 5. Nothing else.

---

### Task 3: Breyta svari

**Files:**
- Create: `src/vinnubord/lib/actionEdit.ts`, `src/vinnubord/lib/actionEdit.test.ts`
- Modify: `src/vinnubord/lib/api.ts`, `src/vinnubord/components/panel/ActionReader.tsx`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

The draft rule gets a file of its own because `lib/actions.ts` has a CLI copy that the parity test compares.

**Interfaces:**
- Produces: `answerDraft(action: Pick<Action, 'kind' | 'answer' | 'answer_text'>): AnswerDraft` with `type AnswerDraft = { text: string; note: string; noteOpen: boolean; was: 'yes' | 'no' | null }`, from `lib/actionEdit.ts`. `changeAnswer(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<void>` from `lib/api.ts`. In `ActionReader`: the state `editing` and the constant `editForm`, which Task 4 reads.

- [ ] **Step 1: The failing tests**, `actionEdit.test.ts` (import `describe`, `expect`, `it` from `vitest`):
  - "a text answer goes into the answer field": `answerDraft({ kind: 'text', answer: null, answer_text: 'Fyrsta svar' })` equals `{ text: 'Fyrsta svar', note: '', noteOpen: false, was: null }`.
  - "a yes with a note opens the note": `{ kind: 'yesno', answer: 'yes', answer_text: 'með fyrirvara' }` gives `{ text: '', note: 'með fyrirvara', noteOpen: true, was: 'yes' }`.
  - "a yes without a note keeps the note closed": `{ kind: 'yesno', answer: 'no', answer_text: null }` gives `{ text: '', note: '', noteOpen: false, was: 'no' }`. The same for `answer_text: '   '`.
  - "a check action has nothing to edit": `{ kind: 'check', answer: null, answer_text: null }` gives `{ text: '', note: '', noteOpen: false, was: null }`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/actionEdit.test.ts`.

- [ ] **Step 3: `actionEdit.ts`.** Implement `answerDraft` to the tests. The file starts with the comment `// What the reader's answer area starts from when a closed action is edited, and who an open action can be handed to.`

- [ ] **Step 4: `api.ts`**, after `answerAction`:

```ts
// A changed answer on a closed action. The database freezes the answer of a closed
// action (hg_actions_fields), so it is reopened and answered again, two writes. If the
// second one fails the action stays open, and a plain answerAction finishes it.
export async function changeAnswer(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<void> {
  await markActionDone(id, false)
  await answerAction(id, answer)
}
```

- [ ] **Step 5: `ActionReader.tsx`.** Import `answerDraft` and `changeAnswer`. The changes, in the order of the file:

  a) State, beside `sent`:

```ts
  // "Breyta svari": the answer form over a closed action, filled with the old answer.
  // Nothing is written until a new answer is sent.
  const [editing, setEditing] = useState(false)
  const [was, setWas] = useState<'yes' | 'no' | null>(null)
```

  b) After `const closed = ...`: `const editForm = editing && !action.cancelled`.

  c) The effect on `[closed]` keeps the fields while the edit form is open (the reopen write of a changed answer flips `closed` in between):

```ts
  // Whenever the action turns closed or open again the lock lifts and the fields clear,
  // except under the edit form, whose text must survive the reopen between its two writes.
  useEffect(() => {
    setSent(false)
    if (editing) return
    setNote('')
    setNoteOpen(false)
    setText('')
  }, [closed])
```

  d) The handlers:

```ts
  const clearFields = () => {
    setNote('')
    setNoteOpen(false)
    setText('')
  }
  const startEdit = () => {
    const draft = answerDraft(action)
    setText(draft.text)
    setNote(draft.note)
    setNoteOpen(draft.noteOpen)
    setWas(draft.was)
    setSent(false)
    setEditing(true)
  }
  const cancelEdit = () => {
    setEditing(false)
    clearFields()
  }
  // Under the edit form a closed action takes the two writes; one left open by a failed
  // second write takes the plain answer.
  const answer = (value: { answer?: 'yes' | 'no'; text?: string }) =>
    void run(() => (editForm && closed ? changeAnswer(action.id, value) : answerAction(action.id, value))).then((ok) => {
      if (!ok) return
      setSent(true)
      if (editForm) cancelEdit()
    })
```

  e) The branches of `answerArea` become `if (closed && !editForm)`, `else if (snooze && !editForm)`, `else`.

  f) In the closed branch the change button: for `action.kind === 'check'` it keeps today's `onClick` and reads `act('reopen')`; for the other two kinds it reads `act('change')` and its `onClick` is `startEdit`.

  g) In the form branch: directly above `<div className="hg-ar-btns">`, `{editForm && was && <p className="hg-ar-when">{act('answerWas', { answer: act(was) })}</p>}`. In place of the `SnoozeMenu` element: `editForm ? <button type="button" className="hg-btn hg-btn-ghost" disabled={busy} onClick={cancelEdit}>{act('cancelEdit')}</button> : <SnoozeMenu ... />` with the menu's props unchanged.

- [ ] **Step 6: Strings**, in `vinnubord.panel.act`:

| Key | English | Icelandic |
| --- | --- | --- |
| `reopen` | `Open again` | `Opna aftur` |
| `answerWas` | `The answer was {{answer}}` | `Svarið var {{answer}}` |
| `cancelEdit` | `Cancel` | `Hætta við` |

- [ ] **Step 7: Run.** `npx vitest run src/vinnubord/lib/actionEdit.test.ts` and `npm run build`. Both green.

- [ ] **Step 8: Commit.** `git commit -m "feat(vinnubord): Breyta svari keeps the old answer until a new one is sent"` after `git add` of the six files.

Verification set: the two commands of Step 7. The browser walk is Task 5. Nothing else.

---

### Task 4: Færa á

**Files:**
- Modify: `src/vinnubord/lib/actionEdit.ts`, `actionEdit.test.ts`, `src/vinnubord/lib/api.ts`
- Create: `src/vinnubord/components/panel/MoveMenu.tsx`
- Modify: `src/vinnubord/components/panel/ActionReader.tsx`, `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

**Interfaces:**
- Consumes: `editForm` in `ActionReader` (Task 3).
- Produces: `moveTargets(participants: Participant[], ownerId: string): { id: string; name: string }[]` from `lib/actionEdit.ts`. `moveAction(id: string, owner: string): Promise<void>` from `lib/api.ts`. The component `MoveMenu`.

- [ ] **Step 1: The failing tests**, in `actionEdit.test.ts`, with three participants Heimir (`short: 'H'`, `display_name: 'Heimir'`), Árni (`short: 'Á'`, `display_name: 'Árni'`) and the service user (`is_service: true`, `display_name: 'Claude þjónusta'`):
  - "everyone but the owner, in the order given": `moveTargets(all, heimir.user_id)` equals `[{ id: arni.user_id, name: 'Árni' }, { id: claude.user_id, name: 'Claude' }]`.
  - "the service user reads Claude whatever its display name": `moveTargets(all, arni.user_id)[1].name === 'Claude'`.
  - "nobody else means an empty list": `moveTargets([heimir], heimir.user_id)` equals `[]`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/actionEdit.test.ts`.

- [ ] **Step 3: `actionEdit.ts`.** Implement `moveTargets` to the tests.

- [ ] **Step 4: `api.ts`**, after `wakeAction`:

```ts
// Hands an open action to another participant. The action's own snooze is cleared, so
// the new owner sees it. The database moves the card with it when the old owner has
// nothing else open on it (0021).
export async function moveAction(id: string, owner: string): Promise<void> {
  const { data, error } = await supabase
    .from('hg_actions')
    .update({ owner, snoozed_until: null, snooze_reason: null })
    .eq('id', id)
    .is('done_at', null)
    .select('id')
  if (error) fail('Gat ekki fært handtakið.', error)
  if (!data?.length) fail('Handtakið er þegar afgreitt.', null)
}
```

- [ ] **Step 5: `MoveMenu.tsx`**, verbatim:

```tsx
import { useRef } from 'react'

type MoveMenuProps = {
  label: string // the summary button text
  busy: boolean
  group?: string // menus with the same group close each other (the details name)
  people: { id: string; name: string }[]
  onPick: (userId: string) => void
}

// "Færa á": hands an open action to another participant. One pick moves it and closes
// the menu. It opens upward, in the reader's answer bar beside Fresta, and stops Esc
// like the snooze menu, so Esc closes only the menu.
export function MoveMenu({ label, busy, group, people, onPick }: MoveMenuProps) {
  const menu = useRef<HTMLDetailsElement>(null)
  if (people.length === 0) return null

  const close = () => {
    menu.current?.removeAttribute('open')
    menu.current?.querySelector('summary')?.focus()
  }

  return (
    <details
      ref={menu}
      name={group}
      className="hg-snooze hg-snooze-up"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !e.currentTarget.open) return
        e.stopPropagation()
        close()
      }}
    >
      <summary className="hg-btn hg-btn-ghost">{label}</summary>
      <div className="hg-snooze-menu">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={busy}
            onClick={() => {
              if (busy) return
              onPick(p.id)
              close()
            }}
          >
            {p.name}
          </button>
        ))}
      </div>
    </details>
  )
}
```

- [ ] **Step 6: `ActionReader.tsx`.** Import `MoveMenu`, `moveAction` and `moveTargets`. In the form branch, the `SnoozeMenu` of Task 3 Step 5 g) is wrapped with the new menu in one group, and both get the same `group`:

```tsx
            <span className="hg-ar-menus">
              <SnoozeMenu
                up
                group={`reader-${action.id}`}
                today={today}
                label={act('snooze')}
                busy={locked}
                onPick={(until, reason) => void run(() => snoozeAction(action.id, until, reason)).then((ok) => ok && onBack())}
              />
              <MoveMenu
                group={`reader-${action.id}`}
                label={act('moveTo')}
                busy={locked}
                people={moveTargets(participants, action.owner)}
                onPick={(owner) => void run(() => moveAction(action.id, owner)).then((ok) => ok && onBack())}
              />
            </span>
```

  Under the edit form the whole span is replaced by the "Hætta við" button, as in Task 3. The snoozed branch gets no menu: a snoozed action is taken up first.

- [ ] **Step 7: `vinnubord.css`**, directly after the rule `.hg-snooze-up .hg-snooze-menu { ... }`:

```css
/* Fresta and Færa á in the reader's answer bar are one group, pushed to the right end
   of its row. Both menus hang from the group, not from their own button, so neither
   leaves the panel when the answer row wraps on a narrow phone. */
.hg-ar-menus { position: relative; display: inline-flex; align-items: center; gap: var(--hg-ar-answer-gap); margin-left: auto; }
.hg-ar-menus > .hg-snooze { position: static; }
```

- [ ] **Step 8: Strings**, in `vinnubord.panel.act`:

| Key | English | Icelandic |
| --- | --- | --- |
| `moveTo` | `Move to` | `Færa á` |

- [ ] **Step 9: Run.** `npx vitest run src/vinnubord/lib/actionEdit.test.ts` and `npm run build`. Both green.

- [ ] **Step 10: Commit.** `git commit -m "feat(vinnubord): Færa á hands an open action to another participant"` after `git add` of the eight files.

Verification set: the two commands of Step 9. The browser walk is Task 5. Nothing else.

---

### Task 5: The walk and docs

**Files:**
- Modify: `cli/README.md`, `CLAUDE.md`
- Create: `docs/progress/NN-oskir-j1.md` (the next free number in `docs/progress/` at build time, 31 or later)

- [ ] **Step 1: Walk it** on the worktree's preview (`npm run build && npm run preview`, port 4173, signed in as the smoke user) at 1440 by 900 and 390 by 844, on one scratch card: `node cli/huginn.mjs item create --project metta --title "Prófanir: lesarinn J1" --status waiting --waiting-on C --json`. Actions are added with `node cli/huginn.mjs action add <id> --project metta --owner C ...`.
  1. Any open action: "Fresta" lists Á morgun, Eftir 3 daga, Eftir viku, Eftir 10 daga, Eftir mánuð in that order, each with its day. On the card's Staða tab "Fresta spjaldi" and "Bíður utanaðkomandi" list the same five.
  2. A `text` action (`--kind text --title "Prófun: hvað heitir kerfið?" --body "Prófun J1."`): answer `Fyrsta svar`. The closed view shows it.
  3. "Breyta svari": the field holds `Fyrsta svar`, and there is "Hætta við" and no "Fresta". With `execute_sql`, `select done_at is not null as closed, answer_text from hg_actions where id = '<aid>'` gives `true` and `Fyrsta svar`. "Hætta við": the closed view is back, and the same query gives the same row.
  4. "Breyta svari", change the text to `Annað svar`, "Senda svar": the closed view reads `Annað svar` once the board has refetched, and the query gives `true` and `Annað svar`.
  5. A `yesno` action (`--kind yesno --title "Prófun: má þetta standa?" --body "Prófun J1."`): answer Já with the note `með fyrirvara`. "Breyta svari": the line `Svarið var Já` stands above the buttons and the note field is open with `með fyrirvara`. Press Nei: the closed view reads Nei with the note.
  6. A second, open `yesno` action: at 390 by 844 its answer row wraps. Open "Fresta", then "Færa á": each menu is whole inside the panel, and opening one closes the other. Esc closes the open menu and leaves the reader open.
  7. A `check` action, closed with "Gert": the button reads "Opna aftur" and opens it again.
  8. "Færa á" on an action of the service user lists Heimir and Árni and not Claude. Do not pick either of them: it would put a test action on a person's list.
  9. The card follows: `node cli/huginn.mjs item set <id> --project metta --status waiting --waiting-on H`, then `node cli/huginn.mjs action add <id> --project metta --owner H --kind check --title "Prófun: fært á Claude" --body "Prófun J1, fært strax."`. Open that action in the web, "Færa á", pick Claude. The reader goes back, the row's owner is C, and after the refetch the card reads that it waits on Claude. The action was on Heimir's list for the minute in between: say so in the progress doc.
  Take a screenshot of items 3, 5 and 6 at each width into `.playwright-mcp/shots/` and name them in the report. Then drop the card: `node cli/huginn.mjs item set <id> --project metta --status dropped --force`.

- [ ] **Step 2: `cli/README.md`.** In the row of `action set <aid>`, inside the closing parenthesis, after `--snooze-reason`: ``; með `--owner` fylgir spjaldið handtakinu ef fyrri eigandi á ekkert annað opið á því og spjaldið er ekki sjálft frestað``.

- [ ] **Step 3: `CLAUDE.md`.**

  In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J1 (2026-12): the reader's answer area, migration 0021. The snooze menu offers five days (tomorrow, 3 days, a week, 10 days, a month). "Breyta svari" on a closed `yesno` or `text` action opens the answer form with the old answer in it and writes nothing until a new answer is sent; "Hætta við" leaves the answer as it was, and a `check` action has "Opna aftur" instead. "Færa á" (`MoveMenu`) hands an open action to another participant, and the card follows when its old owner has nothing else open on it. See `docs/progress/NN-oskir-j1.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in". In "Folder structure", add `actionEdit (the edit draft of a closed action, who an action can be handed to)` to the `lib/` list after `actions (...)` and `MoveMenu` to the `panel/` list after `SnoozeMenu`. Add to "Migrations":

  ```markdown
  - `0021_hg_action_owner_moved` : applied through MCP <date>. Trigger `hg_actions_owner_moved_trg` (after update of `owner` on `hg_actions`, `hg_action_owner_moved`, security definer, execute revoked from public, anon and authenticated): when the owner of an open action changes and the card is `waiting` on the old owner, who has no other open action and no unanswered question on it, the card waits on the new owner. A card snoozed by its own day is left alone, because a change of `waiting_on` would clear the snooze and `waits_for`, and so is a project without `answer_moves_item`. `npm run smoke:hg` scenario 19 covers it (`ok 19/19`).
  ```

  In "Key Patterns", in the bullet "An action is read and answered in its reader", the sentence `"Breyta svari" reopens the action and the database clears the answer.` becomes:

  ```markdown
  "Breyta svari" opens the answer form over the closed action with the old answer in it (`answerDraft` in `lib/actionEdit.ts`) and writes nothing; sending is two updates (`changeAnswer`: the reopen, which clears the answer in the database, then the answer), and the effect that clears the fields skips while the form is open. A `check` action has "Opna aftur", which reopens it. "Færa á" (`MoveMenu`, beside Fresta in one `.hg-ar-menus` group so both menus hang from the group) is one update of `owner` that also clears the action's snooze (`moveAction`).
  ```

  In the same bullet, add `days3`, `days10`, `reopen`, `answerWas`, `cancelEdit` and `moveTo` to the list of hand written keys of `vinnubord.panel.act`. In the bullet "Status is stored, not computed", `Three triggers move it for them:` becomes `Four triggers move it for them:` and, before the sentence `Dragging only arranges the board.`, add `A changed owner of an open action is the fourth (0021): the card follows the action when its old owner has nothing else open on it.`

- [ ] **Step 4: `docs/progress/NN-oskir-j1.md`**, in the shape of `docs/progress/30-bid-h1.md`. Under "What Heimir checks": the five days, "Breyta svari" with "Hætta við" and with a new answer, and "Færa á" Árni from one of his own actions on a card where he has nothing else (the card then waits on Árni).

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): óskir J1, the reader's answer area"` after `git add docs/progress/NN-oskir-j1.md`.

Verification set: the walk of Step 1. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`. The migration is already applied and is compatible with the code on main before the merge: until then only `huginn action set --owner` changes an owner.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's translation cache. Do not copy the file over it: another J plan built at the same time adds its own entries, and a copy would drop them.

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/oskir-j1/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/NN-oskir-j1.md --project metta --repo-path docs/progress/NN-oskir-j1.md --note "Óskir J1: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
