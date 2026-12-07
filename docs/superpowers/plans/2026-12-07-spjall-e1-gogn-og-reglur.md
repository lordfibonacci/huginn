# Spjall E1: data and rules for chat in an action. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The database, the types and the pure rules know what a message in an action is, when an action waits on Claude and when Claude has answered, and the board counts and colours by them. Nothing new can be clicked yet.

**Architecture:** One additive migration (0019) gives `hg_comments` three columns (`action_id`, `asks`, `reply_to`) and `hg_actions` one (`reopened_at`), with one new trigger function and two existing functions redefined with pinned changes. A new pure module, `lib/thread.ts` with its copy `cli/lib/thread.mjs`, decides from a thread whether an action waits on Claude; `mine.ts`, `status.ts` and their CLI copies read it. Nothing is stored about who owes whom.

**Tech Stack:** Postgres (Supabase, plpgsql triggers), TypeScript, vitest, supabase-js in `scripts/hg-smoke.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md`, sections 5 and 6. Huginn card `03a9bf9a` on the board `metta` ("Huginn: aðeins það sem er núna"). This is plan E1 of five (E1, E2, F1, F2 in this repo, G in metta2_new), built in the order E1, E2, G, F1, F2. E2 (the CLI) builds on the names this plan defines.

## Global Constraints

- The migration is additive: no DROP, no DELETE. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0019_hg_action_threads`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines the migration, stop and report BLOCKED: Heimir runs it in the SQL editor and the controller writes that as a Huginn action with the file as payload.
- The Supabase project is shared with other apps. Touch only `hg_` objects.
- No rule reads the clock or the database: every rule is a pure function of board rows and, where a day matters, a `YYYY-MM-DD` day string passed in.
- The web and the CLI must agree: every rule in `src/vinnubord/lib/thread.ts` and every changed rule in `mine.ts` and `status.ts` has the same code in `cli/lib/*.mjs` (types removed, `.mjs` imports), and `cli/lib/parity.test.mjs` proves it.
- No em dashes and no hyphen dashes as punctuation, in code comments, docs and commit messages. Commas, periods or colons.
- Commit prefix and scope as in `CLAUDE.md`: `feat(vinnubord):`, `test(vinnubord):`, `docs(vinnubord):`, with a `Co-Authored-By:` trailer for the model that wrote the commit.
- Build in a worktree: `git worktree add .superpowers/wt/spjall-e1 -b spjall-e1` from the main checkout, `npm install` there, copy `.env`. The main checkout is shared by several sessions: never switch its branch.
- Labels a user can see are hard coded Icelandic in `status.ts` (ruling R5), as today.
- The CLI output (`format.mjs`, `mirror.mjs`, `commands.mjs`) is plan E2. This plan touches `cli/lib/format.mjs` in one function only (`boardOf`, Task 3).
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0019, smoke scenario 17 | `supabase/migrations/0019_hg_action_threads.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | M |
| 2. Types and the thread rules | `src/vinnubord/lib/types.ts`, `thread.ts` (new), `thread.test.ts` (new), `cli/lib/thread.mjs` (new), `cli/lib/parity.test.mjs`, and one line in each test file that builds a `Comment` or `Action` literal | M |
| 3. The mine list reads the thread | `src/vinnubord/lib/mine.ts`, `mine.test.ts`, `cli/lib/mine.mjs`, `cli/lib/format.mjs` (`boardOf` only), `cli/lib/parity.test.mjs`, `src/vinnubord/components/MinePanel.tsx` | M |
| 4. Tone, label and the card chat | `src/vinnubord/lib/status.ts`, `status.test.ts`, `cli/lib/status.mjs`, `cli/lib/parity.test.mjs`, `src/vinnubord/lib/chat.ts`, `chat.test.ts`, `src/vinnubord/components/ItemPanel.tsx` | M |
| 5. Docs | `CLAUDE.md`, `docs/progress/26-spjall-e1.md` (new) | S |

Task 2 touches more than five files only through the one line factory edits: the new fields on `Comment` and `Action` break every test file that builds one of them, so those edits land with the type change or `tsc -b` fails. Task 4 has seven files in two small, unrelated edits (three lines in `status`, one filter in `chat`); they share a task because each alone is under ten lines and both are read by the same reviewer against section 6.

Not a small task (migration, shared rules). Full profile: a review after each task, a Fable review of the whole branch, a review of every fix round. Task 1 on Opus (SQL with judgment), Tasks 2 to 4 on Sonnet (the code is in the plan), Task 5 on Sonnet. Reviews of Tasks 1 and 3 on Opus, of Tasks 2 and 4 on Sonnet.

Implementer verification set, for every task: `npx vitest run` and `npm run build`, and for Task 1 also `npm run smoke:hg`. Nothing else needs checking by an implementer: no browser run, no screenshots, nothing visible changes.

## Review Focus

1. A question added while a reply to an earlier question is being written must stay unanswered, although the reply lands after it. Test: `thread.test.ts` "a reply that names an older question leaves the younger one pending".
2. An action that is closed and opened again must not go back to Claude for a question asked before it was closed, and must not show an old reply as new. Test: `thread.test.ts` "messages before reopened_at do not count".
3. A question must count for Claude on a snoozed card and on a parked card. Test: `mine.test.ts` "an ask line survives a card snooze and Í bið".
4. A plain note (asks false) written after a question must not clear the question, and a note alone must not send the action anywhere. Test: `thread.test.ts` "a note changes nothing".
5. A message in an action must not show in the card chat or light the chat tab dot. Test: `chat.test.ts` "action messages are not card chat".

---

### Task 1: Migration 0019 and smoke scenario 17

**Files:**
- Create: `supabase/migrations/0019_hg_action_threads.sql`
- Modify: `supabase/migrations/README.md` (one line at the end of "Files")
- Modify: `scripts/hg-smoke.mjs` (`TOTAL`, scenario 17)

**Interfaces:**
- Produces: columns `hg_comments.action_id` (uuid, null), `hg_comments.asks` (boolean, default false), `hg_comments.reply_to` (uuid, null), `hg_actions.reopened_at` (timestamptz, null). A comment with `action_id` always carries the `item_id` of that action. `comment.added` events carry `action_id` and `asks` in `data` when the comment is in an action.

- [ ] **Step 1: Write the migration file.** The first part verbatim:

```sql
-- 0019_hg_action_threads
-- A message can belong to an action, can be a question to the service user,
-- and a reply can name the question it answers
-- (spec 2026-12-07-spjall-i-handtaki-design.md, 5). Additive only. Nothing is
-- stored about who owes whom: that is computed from the thread.

alter table hg_actions add constraint hg_actions_id_project_key unique (id, project_id);
alter table hg_actions add column reopened_at timestamptz;

alter table hg_comments
  add column action_id uuid,
  add column asks boolean not null default false,
  add column reply_to uuid;

alter table hg_comments
  add constraint hg_comments_action_id_fkey
    foreign key (action_id, project_id) references hg_actions (id, project_id) on delete cascade,
  add constraint hg_comments_reply_to_fkey
    foreign key (reply_to) references hg_comments (id) on delete set null,
  add constraint hg_comments_asks_check check (not asks or action_id is not null),
  add constraint hg_comments_reply_check check (reply_to is null or action_id is not null);

create index hg_comments_action_idx on hg_comments (action_id);

-- 1. A message in an action lives on that action's card, and its place in the
-- thread never changes. Runs as the caller: a participant can read hg_actions.
create or replace function hg_comments_thread()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_item uuid;
begin
  if tg_op = 'UPDATE' then
    new.action_id := old.action_id;
    new.asks := old.asks;
    new.reply_to := old.reply_to;
    return new;
  end if;
  if new.action_id is null then
    return new;
  end if;
  select a.item_id into v_item
    from hg_actions a
   where a.id = new.action_id and a.project_id = new.project_id;
  if not found then
    raise exception 'hg: action_id is not an action of this project' using errcode = '22023';
  end if;
  new.item_id := v_item;
  new.module_id := null;
  if new.reply_to is not null and not exists (
       select 1 from hg_comments c where c.id = new.reply_to and c.action_id = new.action_id) then
    raise exception 'hg: reply_to is not a message of this thread' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger hg_comments_thread_trg
  before insert or update on hg_comments
  for each row execute function hg_comments_thread();
```

Then two functions redefined with `create or replace`, each copied whole from `supabase/migrations/0018_hg_snooze_answers.sql` with exactly the change named here and no other:

a) `hg_actions_fields()` (0018 lines 49 to 109). Two insertions. Directly after `begin`, before the snooze reason lines:

```sql
  -- reopened_at is written only here.
  if tg_op = 'UPDATE' then
    new.reopened_at := old.reopened_at;
  end if;
```

and inside `if new.done_at is null then`, after the four lines that clear the answer and the handled stamp:

```sql
    if tg_op = 'UPDATE' and old.done_at is not null then
      new.reopened_at := now();
    end if;
```

Repeat the `revoke execute on function hg_actions_fields() from public, anon, authenticated;` line after it. The trigger `hg_actions_zfields_trg` already exists and is not created again.

b) `hg_log_event()` (0018, from line 274 to the end of the function). Only the `hg_comments` branch changes, to:

```sql
  elsif tg_table_name = 'hg_comments' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id, new.module_id,
              coalesce(v_uid, new.user_id), 'comment.added',
              jsonb_strip_nulls(jsonb_build_object(
                'action_id', new.action_id,
                'asks', case when new.asks then true end)));
    end if;
```

Keep whatever `revoke` line follows the function in 0018. Before writing b), read the latest definition of `hg_log_event` in the migrations folder (`grep -ln "function hg_log_event" supabase/migrations/*.sql`, the highest number wins) and confirm it is the one in 0018; if a later file redefines it, copy from that file instead and say so in the report.

- [ ] **Step 2: Apply the migration** with MCP `apply_migration` (see Global Constraints). Then run through MCP `execute_sql` and expect one row each:

```sql
select count(*) from information_schema.columns
 where table_name = 'hg_comments' and column_name in ('action_id', 'asks', 'reply_to');  -- 3
select count(*) from information_schema.columns
 where table_name = 'hg_actions' and column_name = 'reopened_at';                        -- 1
select tgname from pg_trigger where tgname = 'hg_comments_thread_trg';                   -- 1 row
```

- [ ] **Step 3: `supabase/migrations/README.md`.** One line at the end of "Files":

```markdown
- 0019_hg_action_threads: action_id, asks and reply_to on hg_comments (a message in an action, a question to the service user, the question a reply answers), reopened_at on hg_actions, unique (id, project_id) on hg_actions; the trigger hg_comments_thread_trg puts a message on its action's card and freezes the three columns; hg_actions_fields stamps reopened_at; hg_log_event puts action_id and asks in comment.added.
```

- [ ] **Step 4: Smoke scenario 17.** In `scripts/hg-smoke.mjs` set `const TOTAL = 17` and add, after the `try` block of scenario 16 and in the same shape (its own `try`, `scenario = '17 action threads'`, `passed++` at the end as the other scenarios do), these steps. The smoke user is the service user, so every message here is the service user's; the person side of the rules is pure code, tested in Task 2.

  - Insert `item17` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 17'`), push its id to `extraItems`. Insert two actions on it, `a17` and `b17` (`kind: 'check'`, `title: 'smoke 17 a'` and `'smoke 17 b'`, `body: 'b'`, `owner: heimir.user_id`).
  - a: insert a comment `{ project_id, action_id: a17.id, body: 'spurning', asks: true, user_id: me }` with no `item_id`, select `id, item_id, module_id, asks`. Expect `item_id === item17.id`, `module_id === null`, `asks === true`. Call it `q17`.
  - b: insert `{ project_id, item_id: item17.id, body: 'x', asks: true, user_id: me }`. Expect an error whose message includes `hg_comments_asks_check`.
  - c: insert `{ project_id, action_id: crypto.randomUUID(), body: 'x', user_id: me }`. Expect an error (any message).
  - d: insert a comment on `b17` (`cb17`), then insert `{ project_id, action_id: a17.id, body: 'svar', reply_to: cb17.id, user_id: me }`. Expect an error whose message includes `reply_to is not a message of this thread`.
  - e: insert `{ project_id, action_id: a17.id, body: 'svar', reply_to: q17.id, user_id: me }`, select `id, reply_to`. Expect `reply_to === q17.id`. Then update that row with `{ asks: true, action_id: b17.id, reply_to: null }` and read it back: `asks === false`, `action_id === a17.id`, `reply_to === q17.id`.
  - f: read the events of `item17` ordered by `created_at`. The `comment.added` event of step a has `data.action_id === a17.id` and `data.asks === true`; the one of step e has `data.action_id === a17.id` and no `asks` key. Insert a plain card comment `{ project_id, item_id: item17.id, body: 'spjall', user_id: me }` and expect its event's `data` to be `{}` (`Object.keys(data).length === 0`).
  - g: read `reopened_at` of `a17`: null. Update `a17` with `{ reopened_at: new Date().toISOString() }` and read it: still null. Close it (`{ done_at: new Date().toISOString() }`), then reopen it (`{ done_at: null }`), and read it: `reopened_at` is not null.

- [ ] **Step 5: Run the smoke.** `npm run smoke:hg`. Expected last line: `ok 17/17`.

- [ ] **Step 6: Commit.** `git add supabase/migrations/0019_hg_action_threads.sql supabase/migrations/README.md scripts/hg-smoke.mjs && git commit -m "feat(vinnubord): migration 0019, messages in an action"`

---

### Task 2: Types and the thread rules

**Files:**
- Modify: `src/vinnubord/lib/types.ts` (`Comment`, `Action`)
- Create: `src/vinnubord/lib/thread.ts`, `src/vinnubord/lib/thread.test.ts`, `cli/lib/thread.mjs`
- Modify: `cli/lib/parity.test.mjs`
- Modify: every test file `npx tsc -b` reports for a missing field (one line each, Step 6)

**Interfaces:**
- Produces, from `thread.ts` and with the same names from `thread.mjs`:
  - `THREAD_MAX = 4000`
  - `serviceIdOf(participants: Pick<Participant, 'user_id' | 'is_service'>[]): string | null`
  - `threadsByAction(comments: Comment[]): Map<string, Comment[]>`, every thread in time order
  - `pendingAsks(action: Pick<Action, 'reopened_at'>, thread: Comment[], serviceId: string | null): Comment[]`
  - `askOf(action: Pick<Action, 'done_at' | 'reopened_at'>, thread: Comment[], serviceId: string | null): Comment[]`, empty when the action is closed
  - `replyOf(action: Pick<Action, 'done_at' | 'reopened_at'>, thread: Comment[], serviceId: string | null): Comment | null`
- Produces, in `types.ts`: `Comment.action_id: string | null`, `Comment.asks: boolean`, `Comment.reply_to: string | null`, `Action.reopened_at: string | null`.

- [ ] **Step 1: The types.** In `types.ts` add to `Comment`, after `user_id`: `action_id: string | null`, `asks: boolean`, `reply_to: string | null`. Add to `Action`, after `handled_by`: `reopened_at: string | null`.

- [ ] **Step 2: Write the failing tests**, `src/vinnubord/lib/thread.test.ts`. Factory and cases:

```ts
import { describe, expect, it } from 'vitest'
import { askOf, pendingAsks, replyOf, serviceIdOf, threadsByAction, THREAD_MAX } from './thread'
import type { Comment } from './types'

const C = 'u-c'
const H = 'u-h'
let n = 0
const msg = (user_id: string, extra: Partial<Comment> = {}): Comment => {
  n += 1
  return {
    id: `c${String(n).padStart(3, '0')}`,
    created_at: `2026-12-07T10:${String(n).padStart(2, '0')}:00+00:00`,
    project_id: 'p', item_id: 'i', module_id: null, body: 'x', user_id,
    action_id: 'a', asks: false, reply_to: null, ...extra,
  }
}
const open = { done_at: null, reopened_at: null }
const ids = (list: Comment[]) => list.map((c) => c.id)

describe('thread rules', () => {
  it('THREAD_MAX is 4000', () => expect(THREAD_MAX).toBe(4000))

  it('serviceIdOf finds the service user, or null', () => {
    expect(serviceIdOf([{ user_id: H, is_service: false }, { user_id: C, is_service: true }])).toBe(C)
    expect(serviceIdOf([{ user_id: H, is_service: false }])).toBeNull()
  })

  it('threadsByAction groups by action, in time order, and skips card chat', () => {
    const late = msg(H, { created_at: '2026-12-07T12:00:00+00:00' })
    const early = msg(H, { created_at: '2026-12-07T09:00:00+00:00' })
    const other = msg(H, { action_id: 'b' })
    const chat = msg(H, { action_id: null })
    const threads = threadsByAction([late, early, other, chat])
    expect(ids(threads.get('a') ?? [])).toEqual([early.id, late.id])
    expect(ids(threads.get('b') ?? [])).toEqual([other.id])
    expect(threads.size).toBe(2)
  })

  it('a question waits until the service user replies', () => {
    const q = msg(H, { asks: true })
    expect(ids(askOf(open, [q], C))).toEqual([q.id])
    const r = msg(C, { reply_to: q.id })
    expect(askOf(open, [q, r], C)).toEqual([])
    expect(replyOf(open, [q, r], C)?.id).toBe(r.id)
  })

  it('a note changes nothing', () => {
    const note = msg(H)
    expect(askOf(open, [note], C)).toEqual([])
    expect(replyOf(open, [note], C)).toBeNull()
    const q = msg(H, { asks: true })
    const after = msg(H)
    expect(ids(askOf(open, [q, after], C))).toEqual([q.id])
  })

  it('a reply that names an older question leaves the younger one pending', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C, { reply_to: q1.id })
    expect(ids(askOf(open, [q1, q2, r], C))).toEqual([q2.id])
    expect(replyOf(open, [q1, q2, r], C)).toBeNull()
  })

  it('a reply that names the youngest question answers the older ones too', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C, { reply_to: q2.id })
    expect(askOf(open, [q1, q2, r], C)).toEqual([])
  })

  it('a reply without reply_to answers every question before it', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C)
    const q3 = msg(H, { asks: true })
    expect(ids(askOf(open, [q1, q2, r, q3], C))).toEqual([q3.id])
  })

  it('a reply that names a message that is not pending changes nothing', () => {
    const q = msg(H, { asks: true })
    const r = msg(C, { reply_to: 'c-unknown' })
    expect(ids(askOf(open, [q, r], C))).toEqual([q.id])
  })

  it('asks true on a message of the service user is not a question', () => {
    expect(askOf(open, [msg(C, { asks: true })], C)).toEqual([])
  })

  it('a closed action waits on nobody, but pendingAsks still sees the question', () => {
    const q = msg(H, { asks: true })
    const closed = { done_at: '2026-12-07T11:00:00+00:00', reopened_at: null }
    expect(askOf(closed, [q], C)).toEqual([])
    expect(replyOf(closed, [q, msg(C)], C)).toBeNull()
    expect(ids(pendingAsks(closed, [q], C))).toEqual([q.id])
  })

  it('messages before reopened_at do not count', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T08:00:00+00:00' })
    const r = msg(C, { created_at: '2026-12-07T08:30:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    expect(askOf(reopened, [q], C)).toEqual([])
    expect(replyOf(reopened, [q, r], C)).toBeNull()
    const q2 = msg(H, { asks: true, created_at: '2026-12-07T09:30:00+00:00' })
    expect(ids(askOf(reopened, [q, r, q2], C))).toEqual([q2.id])
  })

  it('the reply mark goes when the owner asks again', () => {
    const q = msg(H, { asks: true })
    const r = msg(C)
    const q2 = msg(H, { asks: true })
    expect(replyOf(open, [q, r, q2], C)).toBeNull()
  })

  it('a message of the service user with no question in the thread is not a reply', () => {
    expect(replyOf(open, [msg(C)], C)).toBeNull()
  })

  it('without a service user nothing is ever answered and nothing is a reply', () => {
    const q = msg(H, { asks: true })
    expect(ids(askOf(open, [q, msg(C)], null))).toEqual([q.id])
    expect(replyOf(open, [q, msg(C)], null)).toBeNull()
  })
})
```

- [ ] **Step 3: Run it to see it fail.** `npx vitest run src/vinnubord/lib/thread.test.ts`. Expected: FAIL, `./thread` not found.

- [ ] **Step 4: Write `src/vinnubord/lib/thread.ts`**, verbatim:

```ts
import type { Action, Comment, Participant } from './types'

// Longest message the reader lets a person write in an action.
export const THREAD_MAX = 4000

export function serviceIdOf(participants: Pick<Participant, 'user_id' | 'is_service'>[]): string | null {
  return participants.find((p) => p.is_service)?.user_id ?? null
}

function byTime(a: Comment, b: Comment): number {
  if (a.created_at !== b.created_at) {
    if (a.created_at === null) return -1
    if (b.created_at === null) return 1
    return a.created_at < b.created_at ? -1 : 1
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

// Every action thread on the board, each in time order. Card and module chat
// (no action_id) is left out.
export function threadsByAction(comments: Comment[]): Map<string, Comment[]> {
  const out = new Map<string, Comment[]>()
  for (const c of comments) {
    if (!c.action_id) continue
    const list = out.get(c.action_id)
    if (list) list.push(c)
    else out.set(c.action_id, [c])
  }
  for (const list of out.values()) list.sort(byTime)
  return out
}

// The messages the rules look at: the whole thread, or what was written after
// the action was last opened again. The reader still shows all of it.
function valid(action: Pick<Action, 'reopened_at'>, thread: Comment[]): Comment[] {
  if (!action.reopened_at) return thread
  const from = Date.parse(action.reopened_at)
  return thread.filter((c) => c.created_at !== null && Date.parse(c.created_at) > from)
}

// The questions nobody has answered, oldest first. A question is a message
// with asks by anyone but the service user. A message of the service user
// answers the question its reply_to names and every older one, or every
// question before it when it names none. It does not look at done_at.
export function pendingAsks(action: Pick<Action, 'reopened_at'>, thread: Comment[], serviceId: string | null): Comment[] {
  let pending: Comment[] = []
  for (const c of valid(action, thread)) {
    if (serviceId !== null && c.user_id === serviceId) {
      if (c.reply_to === null) pending = []
      else {
        const i = pending.findIndex((q) => q.id === c.reply_to)
        if (i !== -1) pending = pending.slice(i + 1)
      }
    } else if (c.asks) {
      pending.push(c)
    }
  }
  return pending
}

// The open action waits on the service user while this is not empty.
export function askOf(
  action: Pick<Action, 'done_at' | 'reopened_at'>,
  thread: Comment[],
  serviceId: string | null,
): Comment[] {
  return action.done_at === null ? pendingAsks(action, thread, serviceId) : []
}

// The service user's answer the owner has not reacted to: the action is open,
// nothing is pending, a question was asked, and the last question or answer in
// the thread is an answer. It stands until the owner asks again or closes.
export function replyOf(
  action: Pick<Action, 'done_at' | 'reopened_at'>,
  thread: Comment[],
  serviceId: string | null,
): Comment | null {
  if (action.done_at !== null || serviceId === null) return null
  let asked = false
  let last: Comment | null = null
  for (const c of valid(action, thread)) {
    if (c.user_id === serviceId) last = c
    else if (c.asks) {
      asked = true
      last = c
    }
  }
  if (!asked || last === null || last.user_id !== serviceId) return null
  return pendingAsks(action, thread, serviceId).length === 0 ? last : null
}
```

- [ ] **Step 5: Write `cli/lib/thread.mjs`:** the same file with the type import, the type annotations and the generics removed, nothing else changed (same comments, same order), as `cli/lib/snooze.mjs` mirrors `snooze.ts`.

- [ ] **Step 6: The factories.** Run `npx tsc -b`. For every error "Property 'action_id' is missing" (or `asks`, `reply_to`) add `action_id: null, asks: false, reply_to: null` to that `Comment` literal or factory, and for every "Property 'reopened_at' is missing" add `reopened_at: null` to that `Action` literal or factory. Change nothing else in those files. Repeat until `npx tsc -b` is clean.

- [ ] **Step 7: Parity.** In `cli/lib/parity.test.mjs` import `* as webThread from '../../src/vinnubord/lib/thread.ts'` and `* as cliThread from './thread.mjs'`, and add after the `describe('snooze, mine and action parts parity with the web', ...)` block:

```js
describe('thread parity with the web', () => {
  const C = 'u-c'
  const H = 'u-h'
  const m = (id, user_id, minute, extra = {}) => ({
    id, user_id, created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: 'a', asks: false, reply_to: null, ...extra,
  })
  const THREADS = {
    empty: [],
    note: [m('c1', H, '01')],
    ask: [m('c1', H, '01', { asks: true })],
    'ask, reply': [m('c1', H, '01', { asks: true }), m('c2', C, '02', { reply_to: 'c1' })],
    'ask, ask, reply to first': [m('c1', H, '01', { asks: true }), m('c2', H, '02', { asks: true }), m('c3', C, '03', { reply_to: 'c1' })],
    'ask, ask, reply to second': [m('c1', H, '01', { asks: true }), m('c2', H, '02', { asks: true }), m('c3', C, '03', { reply_to: 'c2' })],
    'ask, bare reply, ask': [m('c1', H, '01', { asks: true }), m('c2', C, '02'), m('c3', H, '03', { asks: true })],
    'service asks': [m('c1', C, '01', { asks: true })],
    'reply only': [m('c1', C, '01')],
  }
  const ACTIONS = [
    { done_at: null, reopened_at: null },
    { done_at: '2026-12-07T11:00:00+00:00', reopened_at: null },
    { done_at: null, reopened_at: '2026-12-07T10:01:30+00:00' },
  ]

  it('THREAD_MAX and serviceIdOf agree', () => {
    expect(cliThread.THREAD_MAX).toBe(webThread.THREAD_MAX)
    for (const list of [[], [{ user_id: H, is_service: false }], [{ user_id: H, is_service: false }, { user_id: C, is_service: true }]])
      expect(cliThread.serviceIdOf(list)).toBe(webThread.serviceIdOf(list))
  })

  it('threadsByAction, pendingAsks, askOf and replyOf agree on every thread, action and service user', () => {
    const all = Object.values(THREADS).flat().map((c, i) => ({ ...c, action_id: i % 2 ? 'a' : 'b' }))
    expect([...cliThread.threadsByAction(all).entries()]).toEqual([...webThread.threadsByAction(all).entries()])
    for (const [name, thread] of Object.entries(THREADS))
      for (const action of ACTIONS)
        for (const service of [C, null]) {
          const label = `${name} ${JSON.stringify(action)} ${service}`
          expect(cliThread.pendingAsks(action, thread, service), label).toEqual(webThread.pendingAsks(action, thread, service))
          expect(cliThread.askOf(action, thread, service), label).toEqual(webThread.askOf(action, thread, service))
          expect(cliThread.replyOf(action, thread, service), label).toEqual(webThread.replyOf(action, thread, service))
        }
  })
})
```

- [ ] **Step 8: Run.** `npx vitest run` and `npm run build`. Expected: all green.

- [ ] **Step 9: Commit.** `git commit -am "feat(vinnubord): the thread rules of an action"` after `git add` of the three new files.

---

### Task 3: The mine list reads the thread

**Files:**
- Modify: `src/vinnubord/lib/mine.ts`, `src/vinnubord/lib/mine.test.ts`
- Modify: `cli/lib/mine.mjs`, `cli/lib/format.mjs` (`boardOf` only), `cli/lib/parity.test.mjs`
- Modify: `src/vinnubord/components/MinePanel.tsx` (two lines, so it compiles)

**Interfaces:**
- Consumes: `serviceIdOf`, `threadsByAction`, `askOf`, `replyOf` from Task 2.
- Produces, from `mine.ts` and with the same names from `mine.mjs`:
  - `MineBoard = Pick<BoardData, 'items' | 'actions' | 'questions' | 'comments' | 'participants'>`
  - `MineLine` gains the member `{ kind: 'ask'; item: Item; action: Action; asks: Comment[]; at: string | null }`, and the `action` member gains `reply: Comment | null`
  - `mineNow(board, userId, today)`, same signature, new rules
  - `mineSnoozed(board, userId, today)`, same signature, skips actions that wait on Claude
  - `mineAsked(board: MineBoard, userId: string): { action: Action; item: Item; asks: Comment[] }[]`
  - `itemAsked(item: Item, board: MineBoard, threads: Map<string, Comment[]>, serviceId: string | null, today: string): boolean`
  - `BoardToday` gains `asked: Set<string>`, and `NO_TODAY` gains `asked: new Set()`

- [ ] **Step 1: Write the failing tests.** In `mine.test.ts` the board factory gains `comments: []` and `participants: [{ user_id: C, is_service: true }, { user_id: ME, is_service: false }, { user_id: OTHER, is_service: false }]` (use the file's own names for the viewer and the other person; add a constant `C = 'u-c'`; cast the participants with `as Participant[]` if the factory is typed). Add a helper `ask(actionId, by, minute, extra)` that builds a `Comment` with `action_id`, `asks: true`, `user_id: by`, `created_at: 2026-12-07T10:<minute>:00+00:00`, and `reply(actionId, minute, extra)` for the service user's message (`asks: false`). Then these tests, each on a card `waiting` on ME unless it says otherwise:

  - "an action that waits on Claude is not a line of its owner, and the card gets no card line": ME owns one open action with a pending ask. `mineNow(board, ME, TODAY)` is `[]`.
  - "it is an ask line for the service user": same board, `mineNow(board, C, TODAY)` has one line with `kind: 'ask'`, the action, `asks` of length 1 and `at` equal to the ask's `created_at`.
  - "an ask line survives a card snooze and Í bið": the same board with `item.snoozed_until: '2026-12-20'`, then with `status: 'parked'`: for C one ask line each time, for ME `[]`. With `status: 'done'`: `[]` for C.
  - "an ask line survives the action's own snooze": the action has `snoozed_until: '2026-12-20'`: one ask line for C.
  - "the service user's own asked action is one ask line, not two lines": the action is owned by C, card waits on C: `mineNow(board, C, TODAY)` has length 1 and `kind: 'ask'`.
  - "a card that waits on Claude with nothing of his and an ask on it has no card line besides the ask line": card `waiting` on C, ME owns the asked action: for C exactly one line, `kind: 'ask'`.
  - "another open action of the owner stays a line": ME owns two open actions, one asked: `mineNow(board, ME, TODAY)` has one `action` line, the other one.
  - "an answered action is back, first, and carries the reply": ME owns `a1` (created 1 Dec) and `a2` (created 2 Dec); `a2` has an ask and a reply. Lines for ME are `a2` then `a1`, the first with `reply` set to the service user's message, the second with `reply: null`.
  - "two answered actions: the newest reply first": both answered, `a1`'s reply later than `a2`'s: order `a1`, `a2`.
  - "mineSnoozed leaves out a snoozed action that waits on Claude": ME owns a snoozed action with a pending ask: `mineSnoozed` is `[]` and `mineAsked(board, ME)` has that action.
  - "mineAsked lists the viewer's asked actions, oldest question first, on open cards only": two cards, an asked action on each, the second card's ask older: order by the ask's `created_at`; a third asked action on a `done` card is left out; an asked action owned by OTHER is left out.
  - "itemAsked: every active action of the owner waits on Claude": true for one asked action; true for one asked and one snoozed; false for one asked and one active; false when ME has an unanswered question on the card; false when the card waits on C; false when the card is not `waiting`.
  - "itemAsked is false on a snoozed card": every open action snoozed, one of them asked (so `itemSnooze` is not null): false.
  - "boardToday.asked holds the asked cards": `boardToday(board, OTHER, TODAY).asked` has the card id for the single asked action board, and `NO_TODAY.asked.size` is 0.

- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/vinnubord/lib/mine.test.ts`. Expected: FAIL (missing exports, wrong lines).

- [ ] **Step 3: Change `src/vinnubord/lib/mine.ts`.** Imports gain `import { askOf, replyOf, serviceIdOf, threadsByAction } from './thread'` and `Comment` from `./types`. The types, `lineId`, the sort and `mineNow` become, verbatim:

```ts
export type MineLine =
  | { kind: 'action'; item: Item; action: Action; at: string | null; reply: Comment | null }
  | { kind: 'question'; item: Item; question: Question; at: string | null }
  | { kind: 'item'; item: Item; at: string | null }
  | { kind: 'ask'; item: Item; action: Action; asks: Comment[]; at: string | null }

export type MineBoard = Pick<BoardData, 'items' | 'actions' | 'questions' | 'comments' | 'participants'>

function lineId(l: MineLine): string {
  if (l.kind === 'action' || l.kind === 'ask') return l.action.id
  if (l.kind === 'question') return l.question.id
  return l.item.id
}

function replyAt(l: MineLine): string | null {
  return l.kind === 'action' && l.reply ? (l.reply.created_at ?? '') : null
}

// Answered actions first, the newest answer first; then oldest first.
function byAge(a: MineLine, b: MineLine): number {
  const ra = replyAt(a)
  const rb = replyAt(b)
  if (ra !== null || rb !== null) {
    if (rb === null) return -1
    if (ra === null) return 1
    if (ra !== rb) return ra > rb ? -1 : 1
  } else if (a.at !== b.at) {
    if (a.at === null) return 1
    if (b.at === null) return -1
    return a.at < b.at ? -1 : 1
  }
  const x = lineId(a)
  const y = lineId(b)
  return x < y ? -1 : x > y ? 1 : 0
}

// What the viewer has to do now. An open action with an unanswered question
// to the service user in its thread is the service user's line (kind ask),
// not its owner's, whatever is snoozed or parked: a question is never hidden.
export function mineNow(board: MineBoard, userId: string, today: string): MineLine[] {
  const serviceId = serviceIdOf(board.participants)
  const threads = threadsByAction(board.comments)
  const threadOf = (a: Action) => threads.get(a.id) ?? []
  const lines: MineLine[] = []
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped') continue
    const actions = board.actions.filter((a) => a.item_id === item.id)
    let asksHere = false
    if (serviceId !== null && userId === serviceId) {
      for (const a of actions) {
        const asks = askOf(a, threadOf(a), serviceId)
        if (asks.length === 0) continue
        asksHere = true
        lines.push({ kind: 'ask', item, action: a, asks, at: asks[0].created_at })
      }
    }
    if (item.status === 'parked') continue
    if (isSnoozed(item.snoozed_until, today)) continue
    const questions = board.questions.filter((q) => q.item_id === item.id)
    let owned = false
    for (const a of actions) {
      if (a.done_at !== null || a.owner !== userId) continue
      owned = true
      if (askOf(a, threadOf(a), serviceId).length > 0) continue
      if (isSnoozed(a.snoozed_until, today)) continue
      lines.push({ kind: 'action', item, action: a, at: a.created_at, reply: replyOf(a, threadOf(a), serviceId) })
    }
    let asked = false
    for (const q of questions) {
      if (q.answer !== null || q.asked_to !== userId) continue
      asked = true
      lines.push({ kind: 'question', item, question: q, at: q.created_at })
    }
    if (
      item.status === 'waiting' &&
      item.waiting_on === userId &&
      !owned &&
      !asked &&
      !asksHere &&
      itemSnooze(item, board.actions, board.questions, today) === null
    ) {
      lines.push({ kind: 'item', item, at: item.created_at })
    }
  }
  return lines.sort(byAge)
}
```

In `mineSnoozed`, compute `serviceId` and `threads` at the top the same way and add, right after the line `if (a.item_id !== item.id || a.done_at !== null || a.owner !== userId) continue`, the line `if (askOf(a, threads.get(a.id) ?? [], serviceId).length > 0) continue`. Then add, after `mineDone`, verbatim:

```ts
// The viewer's open actions that wait on the service user, on open cards,
// the oldest question first. A snoozed one is here, not in mineSnoozed.
export function mineAsked(board: MineBoard, userId: string): { action: Action; item: Item; asks: Comment[] }[] {
  const serviceId = serviceIdOf(board.participants)
  const threads = threadsByAction(board.comments)
  const byId = new Map(board.items.map((i) => [i.id, i]))
  const out: { action: Action; item: Item; asks: Comment[] }[] = []
  for (const a of board.actions) {
    if (a.owner !== userId) continue
    const item = byId.get(a.item_id)
    if (item === undefined || item.status === 'done' || item.status === 'dropped') continue
    const asks = askOf(a, threads.get(a.id) ?? [], serviceId)
    if (asks.length > 0) out.push({ action: a, item, asks })
  }
  const at = (x: { asks: Comment[] }) => x.asks[0].created_at ?? ''
  return out.sort((x, y) =>
    at(x) !== at(y) ? (at(x) < at(y) ? -1 : 1) : x.action.id < y.action.id ? -1 : x.action.id > y.action.id ? 1 : 0,
  )
}

// The card waits on a person, is not snoozed, and everything that person
// could do on it now waits on the service user: at least one of their open
// actions has an unanswered question, every other one is snoozed, and no
// question to them is open. Computed, never stored: waiting_on stays as it is.
export function itemAsked(
  item: Item,
  board: MineBoard,
  threads: Map<string, Comment[]>,
  serviceId: string | null,
  today: string,
): boolean {
  if (item.status !== 'waiting' || item.waiting_on === null || item.waiting_on === serviceId) return false
  if (itemSnooze(item, board.actions, board.questions, today) !== null) return false
  if (board.questions.some((q) => q.item_id === item.id && q.answer === null && q.asked_to === item.waiting_on)) return false
  const own = board.actions.filter((a) => a.item_id === item.id && a.done_at === null && a.owner === item.waiting_on)
  const asked = (a: Action) => askOf(a, threads.get(a.id) ?? [], serviceId).length > 0
  return own.some(asked) && own.every((a) => asked(a) || isSnoozed(a.snoozed_until, today))
}
```

`BoardToday` gains `asked: Set<string> // open items that wait on the service user because of a question in an action`. In `boardToday`, compute `serviceId` and `threads` once, and in the loop that fills `snoozed` add `if (s === null && itemAsked(item, board, threads, serviceId, today)) asked.add(item.id)`; return `asked` with the rest. `NO_TODAY` gains `asked: new Set()`.

- [ ] **Step 4: `cli/lib/mine.mjs`:** the same changes with the types removed (import from `./thread.mjs`). `mineSnoozed` and `mineDone` are not in the CLI copy today; add `mineAsked` and `itemAsked` to it, and leave `mineSnoozed` and `mineDone` out as they are.

- [ ] **Step 5: `cli/lib/format.mjs`, `boardOf` only:**

```js
function boardOf(data) {
  return {
    items: data.items ?? [],
    actions: data.actions ?? [],
    questions: data.questions ?? [],
    comments: data.comments ?? [],
    participants: data.participants ?? [],
  }
}
```

If `npx vitest run cli/lib/format.test.mjs` now fails because a test builds data without `participants`, the default above covers it; change no test.

- [ ] **Step 6: `MinePanel.tsx`, so it compiles.** An ask line is never the web viewer's (the service user does not use the web), so it renders as an action line. In `row`, replace `const isAction = l.kind === 'action'` with `const isAction = l.kind === 'action' || l.kind === 'ask'`, and `onClick: () => onRead({ kind: l.kind, id })` with `onClick: () => onRead({ kind: isAction ? 'action' : 'question', id })`. If `tsc` still narrows `l` wrongly in that function, split the two kinds with an explicit `if (l.kind === 'question')` branch and keep the rendered output identical. Nothing else in the file changes in this plan.

- [ ] **Step 7: Parity.** In `cli/lib/parity.test.mjs`, in the block "snooze, mine and action parts parity with the web":
  - Every board gains `comments` and `participants`: add a constant `const C = 'u-c'` and `const PEOPLE = [{ user_id: C, is_service: true }, { user_id: ME, is_service: false }, { user_id: OTHER, is_service: false }]`, and a third dimension to the board loop, `for (const [threadName, comments] of Object.entries(COMMENT_SETS))`, with

    ```js
    const cm = (id, user_id, minute, extra = {}) => ({
      id, user_id, item_id: 'i', created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: 'a1', asks: false, reply_to: null, ...extra,
    })
    const COMMENT_SETS = {
      none: [],
      asked: [cm('c1', ME, '01', { asks: true })],
      answered: [cm('c1', ME, '01', { asks: true }), cm('c2', C, '02', { reply_to: 'c1' })],
    }
    ```

    The board becomes `{ items: [item], actions, questions, comments, participants: PEOPLE }` and the label gains `threadName`. The count assertion becomes `expect(boards.length).toBe(480)`.
  - `ids` maps an ask line to `{ kind: 'ask', id: l.action.id }`.
  - `flat` gains `asked: [...t.asked].sort()`.
  - The viewers loop becomes `for (const viewer of [ME, OTHER, C])`.
  - In the same loop add `expect(cliMine.mineAsked(board, viewer).map((x) => x.action.id), l).toEqual(webMine.mineAsked(board, viewer).map((x) => x.action.id))`.
  - The two literals `{ today: '', mine: new Set(), mineCount: new Map(), snoozed: ... }` passed to `web.itemTone` in the block "status parity with the web" gain `asked: new Set()`.

- [ ] **Step 8: Run.** `npx vitest run` and `npm run build`. Expected: all green.

- [ ] **Step 9: Commit.** `git commit -am "feat(vinnubord): an asked action is Claude's line, not its owner's"`

---

### Task 4: Tone, label and the card chat

**Files:**
- Modify: `src/vinnubord/lib/status.ts`, `src/vinnubord/lib/status.test.ts`, `cli/lib/status.mjs`, `cli/lib/parity.test.mjs`
- Modify: `src/vinnubord/lib/chat.ts`, `src/vinnubord/lib/chat.test.ts`, `src/vinnubord/components/ItemPanel.tsx`

**Interfaces:**
- Consumes: `BoardToday.asked` from Task 3.
- Produces: `itemTone` returns `'gold'` and `itemStatusLabel` returns `'Bíður Claude, spurt í handtaki'` for an asked card; `toneOf(item, participants, snoozed = null, asked = null)` in `cli/lib/status.mjs`; `cardChat(comments: Comment[], itemId: string): Comment[]` from `chat.ts`.

- [ ] **Step 1: Write the failing tests.**

  In `status.test.ts` (use the file's own factories for the item, the participants and the day; the day literal gains `asked`):
  - "an asked card is gold and reads Bíður Claude, spurt í handtaki": an open item `waiting` on another person, `day.asked` holds its id, `day.mine` and `day.snoozed` are empty: `itemTone` is `'gold'`, `itemStatusLabel` is `'Bíður Claude, spurt í handtaki'`.
  - "the viewer's own line wins over asked": the same with the id also in `day.mine`: `itemTone` is `'coral'` and the label is the one it had before this plan for that item and viewer.
  - "a snoozed card stays stone and reads Frestað": the id in both `day.snoozed` and `day.asked`: `'stone'` and the label starts with `'Frestað til'`.
  - "countBucket does not change": the asked item is `'others'`.

  In `chat.test.ts`:
  - "action messages are not card chat": three comments on item `i`, one with `action_id: 'a'`. `cardChat(comments, 'i')` has the other two; `chatRows(...)` has two `message` rows; `latestForeignCommentAt(comments, 'i', viewer)` ignores the action message even when it is the newest.

- [ ] **Step 2: Run them to see them fail.** `npx vitest run src/vinnubord/lib/status.test.ts src/vinnubord/lib/chat.test.ts`. Expected: FAIL.

- [ ] **Step 3: `status.ts`.** In `itemTone`, after the coral line: `if (isOpen(item) && day.asked.has(item.id)) return 'gold'`. In `itemStatusLabel`, after the snooze line: `if (isOpen(item) && day.asked.has(item.id) && !day.mine.has(item.id)) return 'Bíður Claude, spurt í handtaki'`. Extend the comment above each function with one sentence: an open card whose owner has asked in every action they could act on reads as waiting on Claude (`day.asked`, `lib/mine.ts`), after stone and coral. `countBucket` is not changed: such a card is already `others`, because its owner has no line on it.

- [ ] **Step 4: `cli/lib/status.mjs`.** `toneOf(item, participants, snoozed = null, asked = null)`: after the stone line add `if (isOpen(item) && asked?.has(item.id)) return 'gold'`, and extend the comment: `asked` is a Set of item ids that wait on the service user because of a question in an action.

- [ ] **Step 5: Parity.** In "status parity with the web" add:

```js
  it('toneOf is gold for an asked open item that is not snoozed, in the CLI and on the web', () => {
    const asked = new Set(['i'])
    for (const status of STATUSES.filter((s) => isOpen({ status: s }) && s !== 'parked')) {
      for (const waiting_on of WAITING_ON) {
        const item = { id: 'i', status, waiting_on }
        const label = `${status} ${waiting_on}`
        expect(toneOf(item, participants, null, asked), label).toBe('gold')
        expect(web.itemTone(item, '', participants, { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map(), asked }), label).toBe('gold')
      }
    }
  })
```

- [ ] **Step 6: `chat.ts`.** Add, above `chatRows`:

```ts
// The chat of a card: the comments on the item that belong to no action.
// Messages in an action show in that action's reader and in Saga.
export function cardChat(comments: Comment[], itemId: string): Comment[] {
  return comments.filter((c) => c.item_id === itemId && c.action_id === null)
}
```

`chatRows` starts from `cardChat(comments, itemId)` instead of its own `filter` (the sort stays), and `latestForeignCommentAt` loops over `cardChat(comments, itemId)` (its `c.item_id !== itemId` test goes).

- [ ] **Step 7: `ItemPanel.tsx`.** Line 77, `const comments = data.comments.filter((c) => c.item_id === itemId)`, becomes `const comments = cardChat(data.comments, itemId)`, with `cardChat` added to the import from `../lib/chat`. Before changing it, read every use of that `comments` constant in the file: if one of them is not the chat tab or its dot (for example the Saga tab), leave that use on the unfiltered `data.comments` and say so in the report.

- [ ] **Step 8: Run.** `npx vitest run` and `npm run build`. Expected: all green.

- [ ] **Step 9: Commit.** `git commit -am "feat(vinnubord): an asked card reads as waiting on Claude, action messages stay out of the card chat"`

---

### Task 5: Docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/26-spjall-e1.md`

No review of its own beyond the task review; the Fable final review reads it against the code.

- [ ] **Step 1: `CLAUDE.md`.**
  a) In "Current state", after the last "Núna" bullet, add (with the build date):

  ```markdown
  - Spjall E1 (2026-12): data and rules for chat in an action, migration 0019. A comment can belong to an action (`action_id`), can be a question to the service user (`asks`), and a reply can name the question it answers (`reply_to`). `lib/thread.ts` decides from the thread whether an open action waits on Claude (`askOf`) or Claude has answered (`replyOf`); `mineNow` gives such an action to the service user as an `ask` line and takes it off its owner's list, and `boardToday().asked` marks a card whose owner has asked in everything they could act on. Nothing can be clicked yet (plans F1 and F2). See `docs/progress/26-spjall-e1.md`.
  ```

  b) Add `docs/progress/26-spjall-e1.md` to the sentence that starts "Open items are listed in".
  c) In "Folder structure", in the `lib/` comment, after the entry for `mine`, add `, thread (the messages of an action: who owes an answer)`.
  d) In "hg_ tables", extend the `hg_comments` entry with `since 0019 also action_id, asks and reply_to (a message in an action always carries the item_id of that action)` and the `hg_actions` entry with `and reopened_at (0019)`.
  e) In "Migrations", add a bullet for `0019_hg_action_threads` in the style of the others: how it was applied and on which date, the trigger by name, the two redefined functions, and that `npm run smoke:hg` scenario 17 covers it.
  f) In "Key Patterns", after the "Snooze is a day" bullet, add:

  ```markdown
  - **Who owes an answer in an action is computed from its thread.** A message with `asks` by a person is a question to the service user. The action then waits on Claude until a message of the service user answers it: one with `reply_to` answers that question and every older one, one without answers everything before it. Only messages after `reopened_at` count, so an action that is closed and opened again starts clean. Nothing is stored: the owner stays the owner, `waiting_on` of the card stays, and `mineNow`, `mineAsked`, `itemAsked` and the tone read `lib/thread.ts`. A question is never hidden, not by a snooze and not by Í bið. The card chat is `cardChat`: comments with no `action_id`.
  ```

- [ ] **Step 2: `docs/progress/26-spjall-e1.md`**, in the shape of `docs/progress/22-nuna-a1.md`: what was built, the migration and how it was applied, reviews (filled in by the controller from what the reviews said), what Heimir checks (nothing: no visible change until plan F1), open items.

- [ ] **Step 3: Commit.** `git commit -am "docs(vinnubord): spjall E1, data and rules for chat in an action"` after `git add docs/progress/26-spjall-e1.md`.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Vercel deploys main. The migration is already applied and is compatible with the code on main before the merge (new columns only, `select('*')` everywhere).

## Huginn writes (the controller, not an implementer)

There is no `.huginn-project` file in this repo, so every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `node cli/huginn.mjs plan set <plan id> --project metta --status building`.
- After the merge: `node cli/huginn.mjs file add 03a9bf9a docs/progress/26-spjall-e1.md --project metta --repo-path docs/progress/26-spjall-e1.md --note "Spjall E1: hvað var byggt, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `node cli/huginn.mjs plan set <plan id> --project metta --status done`. The card goes to "Tilbúið til byggingar" by itself while plan E2 is todo.
- Last, after `plan set ... done` (the trigger clears the card's next step and prompt): write the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-07-spjall-prompts.md` (plan E2 unless something changed), with `item set 03a9bf9a --project metta --status ready --next-step ".." --next-prompt-file <file>`.
- If the build changed an interface plan E2 reads (a name or signature in the Interfaces blocks), say so in the card summary.
