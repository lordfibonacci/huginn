# Núna A1: data and rules for snooze and answerable actions. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The database, the types and the pure rules know what a snoozed action, a snoozed card, an answer and "hjá þér núna" are, and the board counts and colours by them. Nothing new can be clicked yet.

**Architecture:** One additive migration (0018) adds columns to `hg_actions`, `hg_items` and `hg_projects` and five small trigger functions; two existing functions and `hg_unread` are redefined with pinned changes. On the web, `lib/snooze.ts` and `lib/mine.ts` hold the rules as pure functions of the board rows and a day string; `boardToday` computes them once and `status.ts`, `cards.ts`, `views.ts` and `layout.ts` read that instead of looking at actions themselves.

**Tech Stack:** Postgres (Supabase, triggers in plpgsql), TypeScript, vitest, supabase-js in `scripts/hg-smoke.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-07-nuna-og-handtok-design.md`, sections 5 and 6. Huginn card `03a9bf9a` on the board `metta` ("Huginn: aðeins það sem er núna"). This is plan A1 of five (A1, A2, B, C in this repo, D in metta2_new). A2 (the CLI) builds on the names this plan defines.

## Global Constraints

- The migration is additive: no DROP, no DELETE. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0018_hg_snooze_answers`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines the migration, stop and report BLOCKED: Heimir runs it in the SQL editor and the controller writes that as a Huginn action with the file as payload.
- The Supabase project is shared with other apps. Touch only `hg_` objects.
- Days are `YYYY-MM-DD` strings in UTC (Icelandic time all year). No rule reads the clock itself: the day is a parameter.
- No em dashes and no hyphen dashes as punctuation, in code comments, docs and commit messages. Commas, periods or colons.
- Commit prefix and scope as in `CLAUDE.md`: `feat(vinnubord):`, `test(vinnubord):`, `docs(vinnubord):`, with a `Co-Authored-By:` trailer for the model that wrote the commit.
- Build in a worktree: `git worktree add .superpowers/wt/nuna-a1 -b nuna-a1` from the main checkout, `npm install` there, copy `.env`. The main checkout is shared by several sessions: never switch its branch.
- The CLI is not changed in this plan except one line of `cli/lib/parity.test.mjs` (Task 3). `waitsFor` stays exported from `status.ts` with its old body until plan A2 replaces both sides.
- Labels a user can see are hard coded Icelandic in `status.ts` (ruling R5), as today.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0018, smoke scenario 16, probe | `supabase/migrations/0018_hg_snooze_answers.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | M |
| 2. Types and the pure rules | `src/vinnubord/lib/types.ts`, `snooze.ts` (new), `snooze.test.ts` (new), `mine.ts` (new), `mine.test.ts` (new), `actions.ts` (new), `actions.test.ts` (new), and one line in each of the 10 test files that build an `Item` or `Action` literal | L |
| 3. The board reads the rules | `status.ts`, `status.test.ts`, `cards.ts`, `cards.test.ts`, `views.ts`, `views.test.ts`, `layout.ts`, `layout.test.ts`, `pages/BoardPage.tsx`, `components/Board.tsx`, `components/PackColumn.tsx`, `components/ItemPanel.tsx`, `components/ModulePanel.tsx`, `cli/lib/parity.test.mjs` | L |
| 4. Docs | `CLAUDE.md`, `docs/progress/22-nuna-a1.md` (new) | S |

Tasks 2 and 3 are L by file count and cannot be split. Task 2: the new fields on `Item` and `Action` break every test file that builds one of them, so the ten one line factory edits have to land with the type change or `tsc -b` fails; the three new rule files are small and tested on their own. Task 3: it changes the signatures of `itemTone`, `itemStatusLabel`, `countBucket`, `countsFor`, `itemsInView` and `moduleTone`, and every caller has to change in the same commit.

Not a small task (migration, shared rules). Full profile: a review after each task, a Fable review of the whole branch, a review of every fix round. Task 1 on Opus (SQL with judgment), Task 2 on Sonnet (transcription), Task 3 on Opus, Task 4 on Sonnet. Reviews of Tasks 1 and 3 on Opus.

## Review Focus

1. A closed action that is updated again (a note edit, an ack) must keep its answer. Test: smoke 16 step c2.
2. An action snoozed to today or an earlier day is active, not snoozed (`>` not `>=`). Test: `snooze.test.ts` "a day that has come is not snoozed".
3. A card that waits on Heimir where his only open action is snoozed but Árni has an active one must not be hidden and must not be coral for Heimir. Test: `mine.test.ts` "another person's active action keeps the card on the board".
4. An old action with one paragraph and no title must still show a title and a body. Test: `actions.test.ts` "single paragraph".
5. A snooze write on a card must not move `updated_at` (it would light the card as recently changed for everyone). Test: smoke 16 step f.

---

### Task 1: Migration 0018, smoke scenario 16 and the probe

**Files:**
- Create: `supabase/migrations/0018_hg_snooze_answers.sql`
- Modify: `supabase/migrations/README.md` (one line at the end of "Files")
- Modify: `scripts/hg-smoke.mjs` (`TOTAL`, scenario 16)

**Interfaces:**
- Produces: columns `hg_actions.title, advice, kind, answer, answer_text, snoozed_until, snooze_reason, handled_at, handled_by`, `hg_items.snoozed_until, snooze_reason`, `hg_projects.answer_moves_item`; event kinds `action.snoozed`, `action.woken`, `item.snoozed`, `item.woken`; `action.done` events carry `answer` and `answer_text` in `data`.

- [ ] **Step 1: Write the migration file.** The first part verbatim:

```sql
-- 0018_hg_snooze_answers
-- Snooze on actions and items, answerable actions, and the answer that hands
-- the card to the service user (spec 2026-12-07-nuna-og-handtok-design.md, 5).
-- Additive only. An answer closes the action through done_at, so every rule
-- that reads done_at (0009, guardClose) is unchanged.

alter table hg_projects add column answer_moves_item boolean not null default false;
update hg_projects set answer_moves_item = true where slug = 'metta';

alter table hg_actions
  add column title text,
  add column advice text,
  add column kind text not null default 'check',
  add column answer text,
  add column answer_text text,
  add column snoozed_until date,
  add column snooze_reason text,
  add column handled_at timestamptz,
  add column handled_by uuid;

alter table hg_items
  add column snoozed_until date,
  add column snooze_reason text;

-- Every action closed before this migration counts as handled, so the list of
-- new answers starts empty. Runs before hg_actions_zfields_trg exists.
update hg_actions set handled_at = done_at where done_at is not null;

alter table hg_actions
  add constraint hg_actions_kind_check check (kind in ('check', 'yesno', 'text')),
  add constraint hg_actions_title_check check (
    title is null or (title = btrim(title) and title <> '' and char_length(title) <= 120)),
  add constraint hg_actions_answer_check check (
    answer is null or (kind = 'yesno' and answer in ('yes', 'no'))),
  add constraint hg_actions_closed_answer_check check (
    done_at is null or cancelled or kind = 'check'
    or (kind = 'yesno' and answer is not null)
    or (kind = 'text' and btrim(coalesce(answer_text, '')) <> '')),
  add constraint hg_actions_snooze_reason_check check (
    snooze_reason is null or char_length(snooze_reason) <= 80);

alter table hg_items
  add constraint hg_items_snooze_reason_check check (
    snooze_reason is null or char_length(snooze_reason) <= 80);

-- 1. Action fields. Fires after hg_actions_stamp_trg and hg_actions_stamp_ins_trg
-- (triggers of one kind fire in name order, and 'z' sorts after 's'), so
-- done_by and cancelled are already settled.
create or replace function hg_actions_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service uuid := hg_service_user(new.project_id);
begin
  if new.snoozed_until is null then
    new.snooze_reason := null;
  end if;

  if tg_op = 'UPDATE' and old.done_at is not null and new.done_at is not null then
    -- Closed and staying closed: the answer is frozen, handled is set once.
    new.kind := old.kind;
    new.answer := old.answer;
    new.answer_text := old.answer_text;
    new.snoozed_until := null;
    new.snooze_reason := null;
    if old.handled_at is not null then
      new.handled_at := old.handled_at;
      new.handled_by := old.handled_by;
    elsif new.handled_at is not null then
      new.handled_at := now();
      new.handled_by := auth.uid();
    else
      new.handled_by := null;
    end if;
    return new;
  end if;

  if new.done_at is null then
    new.answer := null;
    new.answer_text := null;
    new.handled_at := null;
    new.handled_by := null;
  else
    -- Closing now. The service user's own close and a cancel need no handling.
    new.snoozed_until := null;
    new.snooze_reason := null;
    if new.cancelled or new.done_by is not distinct from v_service then
      new.handled_at := now();
      new.handled_by := new.done_by;
    else
      new.handled_at := null;
      new.handled_by := null;
    end if;
  end if;

  if tg_op = 'UPDATE'
     and (new.title is distinct from old.title
          or new.advice is distinct from old.advice
          or new.kind is distinct from old.kind) then
    new.updated_at := now();
    new.updated_by := coalesce(auth.uid(), new.updated_by);
  end if;

  return new;
end;
$$;

revoke execute on function hg_actions_fields() from public, anon, authenticated;

create trigger hg_actions_zfields_trg
  before insert or update on hg_actions
  for each row execute function hg_actions_fields();

-- 2. An answer by a person hands the card to the service user, in projects
-- that ask for it, when that person has nothing else open on the card.
create or replace function hg_action_answered()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service uuid := hg_service_user(new.project_id);
begin
  if old.done_at is not null or new.done_at is null or new.cancelled then
    return null;
  end if;
  if v_service is null or new.done_by is not distinct from v_service then
    return null;
  end if;
  if not exists (select 1 from hg_projects p where p.id = new.project_id and p.answer_moves_item) then
    return null;
  end if;
  if exists (select 1 from hg_actions a
              where a.item_id = new.item_id and a.owner = new.owner and a.done_at is null) then
    return null;
  end if;
  if exists (select 1 from hg_questions q
              where q.item_id = new.item_id and q.asked_to = new.owner and q.answer is null) then
    return null;
  end if;
  update hg_items
     set waiting_on = v_service,
         updated_by = coalesce(auth.uid(), new.done_by)
   where id = new.item_id
     and status = 'waiting'
     and waiting_on = new.owner;
  return null;
end;
$$;

revoke execute on function hg_action_answered() from public, anon, authenticated;

create trigger hg_actions_answered_trg
  after update on hg_actions
  for each row execute function hg_action_answered();

-- 3. A card snooze is cleared by a move of the card, by closing or parking it,
-- and the reason never outlives the day. Fires before hg_items_stamp_trg.
create or replace function hg_items_snooze()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (new.status is distinct from old.status or new.waiting_on is distinct from old.waiting_on)
     and new.snoozed_until is not distinct from old.snoozed_until then
    new.snoozed_until := null;
  end if;
  if new.status in ('done', 'dropped', 'parked') then
    new.snoozed_until := null;
  end if;
  if new.snoozed_until is null then
    new.snooze_reason := null;
  end if;
  return new;
end;
$$;

create trigger hg_items_snooze_trg
  before update on hg_items
  for each row execute function hg_items_snooze();

-- 4. New work wakes a snoozed card: an open action that is not itself
-- snoozed, an open question, a plan entering building or done.
create or replace function hg_wake_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'hg_actions' then
    if new.done_at is not null or new.snoozed_until is not null then
      return null;
    end if;
  elsif tg_table_name = 'hg_questions' then
    if new.answer is not null then
      return null;
    end if;
  elsif tg_table_name = 'hg_plans' then
    if new.status not in ('building', 'done') or new.status is not distinct from old.status then
      return null;
    end if;
  end if;
  update hg_items
     set snoozed_until = null,
         snooze_reason = null
   where id = new.item_id
     and snoozed_until is not null;
  return null;
end;
$$;

revoke execute on function hg_wake_item() from public, anon, authenticated;

create trigger hg_actions_wake_trg
  after insert on hg_actions
  for each row execute function hg_wake_item();

create trigger hg_questions_wake_trg
  after insert on hg_questions
  for each row execute function hg_wake_item();

create trigger hg_plans_wake_trg
  after update of status on hg_plans
  for each row execute function hg_wake_item();

-- 5. A card snooze is silent, like keywords: no updated_at, no updated_by.
create or replace function hg_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_table_name = 'hg_items'
     and to_jsonb(new) - 'pos_x' - 'pos_y' - 'updated_at' - 'updated_by' - 'analyse_lock_until' - 'keywords' - 'snoozed_until' - 'snooze_reason'
       = to_jsonb(old) - 'pos_x' - 'pos_y' - 'updated_at' - 'updated_by' - 'analyse_lock_until' - 'keywords' - 'snoozed_until' - 'snooze_reason' then
    new.updated_at := old.updated_at;
    new.updated_by := old.updated_by;
    return new;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- 6. Snooze and wake are history, never unread.
create or replace function hg_unread(p_project uuid)
returns table (item_id uuid, kind text, n bigint, latest timestamptz)
language sql
stable
security invoker
set search_path = public
as $$
  select e.item_id,
         case when e.kind = 'file.updated' then 'file.added' else e.kind end as kind,
         count(distinct coalesce(e.data->>'file_id', e.id::text))::bigint as n,
         max(e.created_at) as latest
  from hg_events e
  join hg_items i on i.id = e.item_id and i.status not in ('done', 'dropped')
  left join hg_reads r on r.item_id = e.item_id and r.user_id = auth.uid()
  where e.project_id = p_project
    and e.actor is distinct from auth.uid()
    and e.kind not in ('action.snoozed', 'action.woken', 'item.snoozed', 'item.woken')
    and (r.read_at is null or e.created_at > r.read_at)
  group by e.item_id, 2
$$;
```

- [ ] **Step 2: Append `hg_log_event` to the migration.** Copy the whole function from `supabase/migrations/0014_hg_file_replace.sql` (from `create or replace function hg_log_event()` at line 113 to its closing `$$;`) under a comment `-- 7. Events: snooze and wake, and the answer on action.done.` and make exactly these four changes, nothing else:

a) In the `hg_items` branch, in the `else` (update) part, directly after the block `if cardinality(v_fields) > 0 then ... end if;` add:

```sql
      if new.snoozed_until is distinct from old.snoozed_until then
        insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.id, new.module_id,
                coalesce(v_uid, new.updated_by),
                case when new.snoozed_until is null then 'item.woken' else 'item.snoozed' end,
                jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason)));
      end if;
```

b) In the `hg_actions` branch, both places that insert `'action.done'` with `'{}'` (one in the INSERT part, one in the update part): replace the data value `'{}'` with

```sql
jsonb_strip_nulls(jsonb_build_object('answer', new.answer, 'answer_text', new.answer_text))
```

c) In the `hg_actions` update part, directly after the `payload` check and before `if cardinality(v_fields) > 0`, add:

```sql
      if new.title is distinct from old.title then
        v_fields := array_append(v_fields, 'title');
      end if;
      if new.advice is distinct from old.advice then
        v_fields := array_append(v_fields, 'advice');
      end if;
      if new.kind is distinct from old.kind then
        v_fields := array_append(v_fields, 'kind');
      end if;
```

d) In the `hg_actions` update part, as the last statement before the `end if;` that closes the `else`, add:

```sql
      if new.done_at is null and new.snoozed_until is distinct from old.snoozed_until then
        insert into hg_events (created_at, project_id, item_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.item_id, v_uid,
                case when new.snoozed_until is null then 'action.woken' else 'action.snoozed' end,
                jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason)));
      end if;
```

Then run `diff <(sed -n '113,/^\$\$;/p' supabase/migrations/0014_hg_file_replace.sql) <(sed -n '/^-- 7\. Events/,$p' supabase/migrations/0018_hg_snooze_answers.sql)` and paste the diff in the report: it must show only the comment line and the four changes.

- [ ] **Step 3: `supabase/migrations/README.md`.** Add at the end of "Files":

```markdown
- 0018_hg_snooze_answers: title, advice, kind, answer, answer_text, snoozed_until, snooze_reason, handled_at and handled_by on hg_actions; snoozed_until and snooze_reason on hg_items (silent, like keywords); answer_moves_item on hg_projects (true for metta); the triggers hg_actions_zfields_trg, hg_actions_answered_trg, hg_items_snooze_trg and the three wake triggers; hg_log_event logs snooze, wake and the answer; hg_unread skips snooze and wake.
```

- [ ] **Step 4: Write smoke scenario 16 before applying.** In `scripts/hg-smoke.mjs` set `const TOTAL = 16` and add the scenario directly after scenario 15's `passed++`, inside the same `try`. It creates its own item (push the id to `extraItems`, as scenario 10 f does) with `status: 'waiting', waiting_on: heimir.user_id`. The signed in user is the service user, so `me === claude.user_id`. Steps and assertions, in this order:

  - a: insert an action `{ kind: 'yesno', title: 'Má þetta standa?', body: 'b', owner: heimir.user_id }`. Update it with only `done_at`: expect an error whose message contains `hg_actions_closed_answer_check`.
  - b: update it with `{ done_at, answer: 'yes', answer_text: 'með fyrirvara' }`. Read the row: `answer === 'yes'`, `answer_text === 'með fyrirvara'`, `handled_at !== null` (the service user closed it), `snoozed_until === null`. The newest `action.done` event of the item has `data.answer === 'yes'` and `data.answer_text === 'með fyrirvara'`.
  - c: the card still has `waiting_on === heimir.user_id` (the service user's close never moves it).
  - c2: update the closed row with `{ answer: 'no' }`: read it, `answer` is still `'yes'`.
  - d: update it with `{ done_at: null }`: `answer`, `answer_text` and `handled_at` are all null.
  - e: update `{ title: 'Ný fyrirsögn' }`: `updated_at !== null`, and the newest `action.updated` event has `data.fields` equal to `['title']`.
  - f: read the item's `updated_at`. Update the item `{ snoozed_until: '2099-01-01', snooze_reason: 'Bíður RV' }`. Read it: `updated_at` is unchanged, `snoozed_until === '2099-01-01'`, and the events hold one `item.snoozed` with `data.until === '2099-01-01'` and `data.reason === 'Bíður RV'`.
  - g: insert an open action with `snoozed_until: '2099-01-01'`: the item is still snoozed, and an `action.snoozed` event is NOT logged for an insert. Insert a second open action without snooze: the item's `snoozed_until` and `snooze_reason` are null and one `item.woken` event exists.
  - h: snooze the item again, then update it `{ waiting_on: arni.user_id }`: `snoozed_until` is null.
  - i: update the first action of step g `{ snoozed_until: null }`: one `action.woken` event exists. Update it `{ snoozed_until: '2099-02-01', snooze_reason: 'x' }`, then `{ snoozed_until: null }`: `snooze_reason` is null.

- [ ] **Step 5: Run the smoke, see scenario 16 fail.** Run: `npm run smoke:hg`. Expected: `FAIL 16 ...` naming a missing column.

- [ ] **Step 6: Apply the migration** with `apply_migration` (name `0018_hg_snooze_answers`, the file's full text). Then run through `execute_sql`:

```sql
select count(*) filter (where done_at is not null and handled_at is null) as closed_unhandled,
       (select answer_moves_item from hg_projects where slug = 'metta') as metta,
       (select answer_moves_item from hg_projects where slug = 'fastaust') as fastaust
from hg_actions;
```

Expected: `closed_unhandled = 0`, `metta = true`, `fastaust = false`.

- [ ] **Step 7: Run the smoke.** Run: `npm run smoke:hg`. Expected: `ok 16/16`.

- [ ] **Step 8: Run the probe for the branch the smoke cannot reach** (a person answers). Through `execute_sql`, verbatim. It rolls itself back by raising:

```sql
do $$
declare
  v_project uuid;
  v_h uuid;
  v_c uuid;
  v_item uuid;
  v_act uuid;
  v_row record;
begin
  select id into v_project from hg_projects where slug = 'metta';
  select user_id into v_h from hg_participants where project_id = v_project and short = 'H';
  select user_id into v_c from hg_participants where project_id = v_project and is_service;
  perform set_config('request.jwt.claims', json_build_object('sub', v_h, 'role', 'authenticated')::text, true);

  insert into hg_items (project_id, title, status, waiting_on, created_by)
  values (v_project, 'probe 0018', 'waiting', v_h, v_h) returning id into v_item;
  insert into hg_actions (project_id, item_id, body, owner, kind, title)
  values (v_project, v_item, 'probe', v_h, 'yesno', 'Probe?') returning id into v_act;
  update hg_actions set done_at = now(), answer = 'no', answer_text = 'af því' where id = v_act;

  select waiting_on, status into v_row from hg_items where id = v_item;
  if v_row.status <> 'waiting' or v_row.waiting_on is distinct from v_c then
    raise exception 'PROBE FAIL item %', v_row;
  end if;
  select handled_at, done_by, answer into v_row from hg_actions where id = v_act;
  if v_row.handled_at is not null or v_row.done_by is distinct from v_h or v_row.answer <> 'no' then
    raise exception 'PROBE FAIL action %', v_row;
  end if;

  update hg_actions set handled_at = now() where id = v_act;
  select handled_at, handled_by into v_row from hg_actions where id = v_act;
  if v_row.handled_at is null then
    raise exception 'PROBE FAIL ack %', v_row;
  end if;

  raise exception 'PROBE ok 0018';
end $$;
```

Expected: the call fails with `PROBE ok 0018`. Any `PROBE FAIL` line is a bug in the migration: report it, do not edit the applied file, write the fix as `0018b`.

- [ ] **Step 9: Commit.**

```bash
git add supabase/migrations/0018_hg_snooze_answers.sql supabase/migrations/README.md scripts/hg-smoke.mjs
git commit -m "feat(vinnubord): migration 0018, snooze and answers on actions and items"
```

Verification set for the implementer: `npm run smoke:hg` (16/16), the count query of Step 6 and the probe of Step 8. Nothing else needs checking by the implementer.

---

### Task 2: Types and the pure rules

**Files:**
- Modify: `src/vinnubord/lib/types.ts`
- Create: `src/vinnubord/lib/snooze.ts`, `snooze.test.ts`, `mine.ts`, `mine.test.ts`, `actions.ts`, `actions.test.ts`
- Modify (one line each, the factory that builds the literal): `cards.test.ts`, `continuation.test.ts`, `filters.test.ts`, `layout.test.ts`, `list.test.ts`, `panel.test.ts`, `recent.test.ts`, `search.test.ts`, `status.test.ts`, `views.test.ts` in `src/vinnubord/lib/`

**Interfaces:**
- Produces, `types.ts`:

```ts
export type ActionKind = 'check' | 'yesno' | 'text'
// added to Project
  answer_moves_item: boolean
// added to Item
  snoozed_until: string | null
  snooze_reason: string | null
// added to Action
  title: string | null
  advice: string | null
  kind: ActionKind
  answer: 'yes' | 'no' | null
  answer_text: string | null
  snoozed_until: string | null
  snooze_reason: string | null
  handled_at: string | null
  handled_by: string | null
```

- Produces, `snooze.ts`:

```ts
export const SNOOZE_BACK_DAYS = 2
export type Snooze = { until: string; reason: string | null }
export function dayOf(now: number): string                                  // UTC 'YYYY-MM-DD'
export function isSnoozed(until: string | null, today: string): boolean     // until !== null && until > today
export function isBack(until: string | null, today: string): boolean        // until <= today, at most SNOOZE_BACK_DAYS ago
export function snoozeDay(until: string): string                            // '2026-12-14' -> '14. des.'
export function itemSnooze(item: Item, actions: Action[], questions: Question[], today: string): Snooze | null
```

- Produces, `mine.ts`:

```ts
export type MineLine =
  | { kind: 'action'; item: Item; action: Action; at: string | null }
  | { kind: 'question'; item: Item; question: Question; at: string | null }
  | { kind: 'item'; item: Item; at: string | null }
export type MineBoard = Pick<BoardData, 'items' | 'actions' | 'questions'>
export function mineNow(board: MineBoard, userId: string, today: string): MineLine[]
export type BoardToday = {
  today: string
  mine: Set<string>               // ids of items with at least one line for the viewer
  mineCount: Map<string, number>  // action and question lines per item id, items without one are absent
  snoozed: Map<string, Snooze>    // open items that are snoozed today, by id
}
export function boardToday(board: MineBoard, viewerId: string, today: string): BoardToday
export const NO_TODAY: BoardToday  // empty sets and maps, today ''
```

- Produces, `actions.ts`:

```ts
export const ACTION_TITLE_MAX = 120
export const ACTION_TITLE_CLIP = 90
export type ActionParts = { title: string; body: string; advice: string | null }
export function actionParts(action: Pick<Action, 'title' | 'body' | 'advice'>): ActionParts
```

- [ ] **Step 1: `types.ts`.** Add the fields above. Run `npx tsc -b`: it fails in the ten test files. In each, add to the `Item` factory `snoozed_until: null, snooze_reason: null,` and to the `Action` factories (`status.test.ts`, `recent.test.ts`) `title: null, advice: null, kind: 'check', answer: null, answer_text: null, snoozed_until: null, snooze_reason: null, handled_at: null, handled_by: null,`. Add `answer_moves_item: false` to any `Project` literal `tsc` names. Run `npx tsc -b` again: clean.

- [ ] **Step 2: Write `snooze.test.ts`.** Factories as in `status.test.ts` (item, action, a `question` factory with `answer: null, asked_to: null`). Tests:

```ts
it('dayOf is the UTC day', () => {
  expect(dayOf(Date.parse('2026-12-07T23:59:59Z'))).toBe('2026-12-07')
  expect(dayOf(Date.parse('2026-12-08T00:00:00Z'))).toBe('2026-12-08')
})
it('a day that has come is not snoozed', () => {
  expect(isSnoozed('2026-12-08', '2026-12-07')).toBe(true)
  expect(isSnoozed('2026-12-07', '2026-12-07')).toBe(false)
  expect(isSnoozed('2026-12-01', '2026-12-07')).toBe(false)
  expect(isSnoozed(null, '2026-12-07')).toBe(false)
})
it('isBack covers the day itself and two days after', () => {
  expect(isBack('2026-12-07', '2026-12-07')).toBe(true)
  expect(isBack('2026-12-05', '2026-12-07')).toBe(true)
  expect(isBack('2026-12-04', '2026-12-07')).toBe(false)
  expect(isBack('2026-12-08', '2026-12-07')).toBe(false)
  expect(isBack(null, '2026-12-07')).toBe(false)
})
it('snoozeDay is day and short Icelandic month', () => {
  expect(snoozeDay('2026-12-14')).toBe('14. des.')
  expect(snoozeDay('2027-01-07')).toBe('7. jan.')
  expect(snoozeDay('2027-03-01')).toBe('1. mars')
})
```

and for `itemSnooze`, with `T = '2026-12-07'`, an item `{ status: 'waiting', waiting_on: ME }`:
  - own `snoozed_until: '2026-12-20', snooze_reason: 'r'` gives `{ until: '2026-12-20', reason: 'r' }`, whatever the actions are.
  - own `snoozed_until: '2026-12-07'` and no actions gives `null`.
  - two open actions of ME snoozed to `'2026-12-14'` (reason `'Bíður RV'`) and `'2026-12-10'` (reason `null`) give `{ until: '2026-12-10', reason: null }`.
  - the same with a third open action of OTHER that is not snoozed gives `null`.
  - the same two with an unanswered question on the item gives `null`.
  - one open snoozed action of OTHER while the item waits on ME (ME owns nothing open) gives `null`.
  - a done action is ignored: one snoozed open action of ME and one done action give the snooze.
  - status `'building'` with every open action snoozed gives `null`.

- [ ] **Step 3: Run it, see it fail.** Run: `npx vitest run src/vinnubord/lib/snooze.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 4: Write `snooze.ts`.** Months, verbatim: `['jan.', 'feb.', 'mars', 'apr.', 'maí', 'júní', 'júlí', 'ág.', 'sept.', 'okt.', 'nóv.', 'des.']`. `itemSnooze`:

```ts
export function itemSnooze(item: Item, actions: Action[], questions: Question[], today: string): Snooze | null {
  if (isSnoozed(item.snoozed_until, today)) return { until: item.snoozed_until as string, reason: item.snooze_reason }
  if (item.status !== 'waiting' || item.waiting_on === null) return null
  const open = actions.filter((a) => a.item_id === item.id && a.done_at === null)
  if (!open.some((a) => a.owner === item.waiting_on)) return null
  if (!open.every((a) => isSnoozed(a.snoozed_until, today))) return null
  if (questions.some((q) => q.item_id === item.id && q.answer === null)) return null
  const first = open.reduce((a, b) => ((b.snoozed_until as string) < (a.snoozed_until as string) ? b : a))
  return { until: first.snoozed_until as string, reason: first.snooze_reason }
}
```

- [ ] **Step 5: Run it.** Expected: PASS.

- [ ] **Step 6: Write `mine.test.ts`.** `T = '2026-12-07'`. Tests, each on a small board:
  - "an open action of mine on an open card is a line": one `action` line, `at` is the action's `created_at`.
  - "a snoozed action is no line", "a done action is no line", "an action of another owner is no line".
  - "an action on a parked card is no line" (`status: 'parked'`), "on a done card is no line", "on a card snoozed by its own date is no line".
  - "an open question to me is a line", and not when answered, not on a parked card.
  - "a card that waits on me with nothing of mine on it is one item line" (`status: 'waiting', waiting_on: ME`, no actions).
  - "a card that waits on me where I own an open action is no item line" (the action is the line).
  - "a card that waits on me where my only open action is snoozed is no line at all", and `boardToday(...).snoozed.has(id)` is true.
  - "another person's active action keeps the card on the board": the card waits on ME, ME owns one snoozed action, OTHER owns one active action. `boardToday(board, ME, T)`: `snoozed.has(id)` false, `mine.has(id)` false. `boardToday(board, OTHER, T)`: `mine.has(id)` true, `mineCount.get(id)` 1.
  - "lines sort oldest first, null stamps last, then by id": three lines with `created_at` `'2026-12-03'`, `'2026-12-01'`, `null`.
  - "mineCount counts action and question lines, not item lines": a card with two actions of mine gives 2; a card with only an item line is in `mine` and absent from `mineCount`.
  - "a closed card is never in snoozed": `status: 'done', snoozed_until: '2099-01-01'`.

- [ ] **Step 7: Run it, see it fail, then write `mine.ts`.** `mineNow` rules, in full:
  - Skip an item when it is closed (`done`, `dropped`), `parked`, or `isSnoozed(item.snoozed_until, today)`.
  - Action line: `done_at === null`, `owner === userId`, `!isSnoozed(a.snoozed_until, today)`. `at = a.created_at`.
  - Question line: `answer === null`, `asked_to === userId`. `at = q.created_at`.
  - Item line: `status === 'waiting'`, `waiting_on === userId`, `itemSnooze(...) === null`, the user owns no open action on it (snoozed ones count as owned) and no unanswered question on it is asked to the user. `at = item.created_at`.
  - Sort by `at` ascending as strings, `null` last, ties by the id of the action, question or item.
  `boardToday`: `snoozed` holds `itemSnooze` of every open item that is not `parked`; `mine` and `mineCount` come from `mineNow`. `NO_TODAY = { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map() }`.

- [ ] **Step 8: Write `actions.test.ts` and `actions.ts`.** Tests:

```ts
it('a title wins', () => {
  expect(actionParts({ title: 'T', body: 'meginmál', advice: 'ráð' })).toEqual({ title: 'T', body: 'meginmál', advice: 'ráð' })
})
it('three part body: heading, text, advice', () => {
  const body = 'Senda prófpóst\n\nClaude þarf eitt eintak.\nÍ tveimur línum.\n\nRáðlegging: Gerðu þetta fyrst.'
  expect(actionParts({ title: null, body, advice: null })).toEqual({
    title: 'Senda prófpóst', body: 'Claude þarf eitt eintak.\nÍ tveimur línum.', advice: 'Gerðu þetta fyrst.',
  })
})
it('single paragraph', () => {
  const body = 'Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í lykilorðastjóra og segja Árna frá.'
  const p = actionParts({ title: null, body, advice: null })
  expect(p.title).toBe('Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í')
  expect(p.body).toBe(body)
  expect(p.advice).toBeNull()
})
it('a first paragraph over 120 characters is not a heading', () => {
  const long = 'a'.repeat(121)
  const p = actionParts({ title: null, body: `${long}\n\nmeira`, advice: null })
  expect(p.title).toBe('a'.repeat(90))
  expect(p.body).toBe(`${long}\n\nmeira`)
})
it('CRLF bodies split like LF bodies', () => {
  expect(actionParts({ title: null, body: 'Fyrirsögn\r\n\r\nTexti', advice: null }).title).toBe('Fyrirsögn')
})
it('an explicit advice column beats an advice paragraph', () => {
  expect(actionParts({ title: 'T', body: 'x\n\nRáðlegging: gamalt', advice: 'nýtt' }).advice).toBe('nýtt')
})
```

  Rule for `actionParts`: normalise `\r\n` to `\n`; paragraphs are split on one or more blank lines and trimmed. With a `title`: `body` is the whole text, `advice` the column. Without: when there are two or more paragraphs and the first is at most `ACTION_TITLE_MAX` characters, it is the title and the rest (joined with `\n\n`) the body; otherwise the title is the first `ACTION_TITLE_CLIP` characters of the text with whitespace collapsed, cut back to the last space when the cut falls inside a word, and the body is the whole text. In the no title case only, a paragraph that starts with `Ráðlegging:` is removed from the body and its text after the colon, trimmed, is the advice.

- [ ] **Step 9: Run everything.** Run: `npx vitest run src/vinnubord/lib` and `npx tsc -b`. Expected: all green.

- [ ] **Step 10: Commit.**

```bash
git add src/vinnubord/lib
git commit -m "feat(vinnubord): snooze, mine and action part rules as pure functions"
```

Verification set: `npx vitest run src/vinnubord/lib`, `npx tsc -b`. Nothing else.

---

### Task 3: The board reads the rules

**Files:** as in the size table.

**Interfaces:**
- Consumes: `boardToday`, `BoardToday`, `NO_TODAY` from `lib/mine.ts`; `dayOf`, `snoozeDay` from `lib/snooze.ts`.
- Produces, `status.ts` (new signatures, the `day` parameter is required everywhere):

```ts
export function itemTone(item: Item, viewerId: string, participants: Participant[], day: BoardToday): Tone
export function itemStatusLabel(item: Item, viewerId: string, participants: Participant[], day: BoardToday): string
export function countBucket(item: Item, day: BoardToday): keyof Counts | null
export function countsFor(items: Item[], day: BoardToday, unreadIds: Set<string>): Counts
export function wireMode(item: Item, tone: Tone): WireMode
```

  `mineActionsByItem` is deleted. `waitsFor` stays as it is, with this comment above it: `// Old rule, kept only for the CLI parity test until plan A2 replaces both sides. The web does not call it.`
- Produces, others: `itemsInView(items, modules, day: BoardToday, view, now = Date.now())` in `views.ts`; `moduleTone(module, items, viewerId, participants, day: BoardToday)` in `layout.ts`; `CardContext` in `cards.ts` loses `actions` and gains `day: BoardToday`; `CardModel` gains `snoozed: Snooze | null`.

- [ ] **Step 1: Rewrite the tests first.** In `status.test.ts` build days with a helper `const day = (over: Partial<BoardToday> = {}): BoardToday => ({ ...NO_TODAY, ...over })`. Replace the `waitsFor`, `mineActionsByItem`, `countBucket`, `countsFor`, `itemTone` and `itemStatusLabel` tests with:
  - `itemTone`: a waiting item in `day({ mine: new Set(['i1']) })` is `coral` even when `waiting_on` is OTHER; a waiting item on ME that is not in `mine` is `lilac`; waiting on the service user is `gold`; any open item in `day({ snoozed: new Map([['i1', { until: '2026-12-14', reason: null }]]) })` is `stone`; `new`, `ready`, `building`, `parked`, `done` as before.
  - `itemStatusLabel`: a snoozed open item reads `Frestað til 14. des.`; a closed item with a snooze entry reads `Lokið`; the rest as before.
  - `countBucket`: closed is `null`; in `mine` is `'mine'` for every open status except `parked`; snoozed is `'parked'`; otherwise by status as before.
  - `countsFor`: two items, one in `mine`, one snoozed, give `mine: 1, parked: 1`.
  - `wireMode`: tone `stone` on an open waiting item is `'parked'`.
  Keep one `waitsFor` test (the old body is unchanged). Update `cards.test.ts`, `views.test.ts` and `layout.test.ts` to the new signatures (`day: NO_TODAY` where the test is not about this), and add: `cards.test.ts` "a snoozed card has tone stone, bucket parked, mode parked, the Frestað label and the snooze on the model"; `views.test.ts` "a view without the stone tone hides a snoozed card"; `layout.test.ts` "moduleTone skips a snoozed first item".

- [ ] **Step 2: Run them, see them fail.** Run: `npx vitest run src/vinnubord/lib`. Expected: FAIL on signatures.

- [ ] **Step 3: `status.ts`.**
  - `itemTone`: first line `if (isOpen(item) && day.snoozed.has(item.id)) return 'stone'`. In the `waiting` case the coral test becomes `if (day.mine.has(item.id)) return 'coral'`.
  - `itemStatusLabel`: first lines `const snooze = isOpen(item) ? day.snoozed.get(item.id) : undefined` and `if (snooze) return \`Frestað til ${snoozeDay(snooze.until)}\``.
  - `countBucket(item, day)`: `if (!isOpen(item)) return null`, `if (day.mine.has(item.id)) return 'mine'`, `if (day.snoozed.has(item.id)) return 'parked'`, then the status switch as today.
  - `countsFor(items, day, unreadIds)`: as today, calling the new `countBucket`.
  - `wireMode`: `if (!isOpen(item) || tone === 'stone') return 'parked'`.

- [ ] **Step 4: `cards.ts`, `views.ts`, `layout.ts`.**
  - `cards.ts`: `CardContext.actions` removed, `day: BoardToday` added. In `cardModels`: `const tone = itemTone(item, viewerId, participants, ctx.day)`, `const bucket = countBucket(item, ctx.day)`, the label call gets `ctx.day`, and the model gets `snoozed: isOpen(item) ? (ctx.day.snoozed.get(item.id) ?? null) : null`.
  - `views.ts`: `itemsInView(items, modules, day, view, now)`, the `actions` and `viewerId` parameters are gone, `countBucket(item, day)`.
  - `layout.ts`: `moduleTone(module, items, viewerId, participants, day)`; the first item is the first open one that is neither `parked` nor in `day.snoozed`; `itemTone(first, viewerId, participants, day)`.

- [ ] **Step 5: The components.**
  - `pages/BoardPage.tsx`: after `const now = useMemo(...)` add

    ```ts
    // The viewer's standing for the day: what is theirs now and what is snoozed.
    const day = useMemo(() => (loaded ? boardToday(data, viewerId, dayOf(now)) : NO_TODAY), [loaded, data, viewerId, now])
    ```

    `itemsInView(data.items, data.modules, day, activeView.view, now)`, `countsFor(visibleItems, day, new Set(unreadByItem.keys()))`, `cardModels(..., { ..., day, ... })` without `actions`, and `const mineByItem = day.mineCount` (delete the `mineActionsByItem` memo). Add `day` to each dependency list that used `data.actions` or `viewerId` for these. Pass `day={day}` to `<Board>`, `<ItemPanel>` and `<ModulePanel>`.
  - `components/Board.tsx`: a new prop `day: BoardToday`. Delete the `mineByItem` memo and read `day.mineCount.get(c.item.id) ?? 0`. `parked={c.item.status === 'parked' || c.snoozed !== null}`. Pass `day={day}` to every `<PackColumn>`.
  - `components/PackColumn.tsx`: a new prop `day: BoardToday`, passed to `moduleTone`.
  - `components/ItemPanel.tsx` and `components/ModulePanel.tsx`: a new prop `day: BoardToday`, passed to `itemTone`, `itemStatusLabel` and `moduleTone`.

- [ ] **Step 6: `cli/lib/parity.test.mjs`.** In the test "toneOf matches itemTone seen by no particular viewer", pass a fourth argument to `web.itemTone`: `{ today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map() }`. Nothing else in the file changes.

- [ ] **Step 7: Run everything.** Run: `npm run test` and `npm run build`. Expected: all tests pass, build green.

- [ ] **Step 8: See it on the board.** With the worktree's dev server (`npm run dev`) signed in as the smoke user, through `execute_sql` set `snoozed_until = current_date + 7, snooze_reason = 'prufa'` on one open card of the project `metta` that waits on the service user, reload: the card is faded like a parked card, reads `Frestað til <dagur>`, and the "í bið" pill is one higher. Set `snoozed_until = null` again and confirm the card is back. Name the card id and both observations in the report.

- [ ] **Step 9: Commit.**

```bash
git add src cli/lib/parity.test.mjs
git commit -m "feat(vinnubord): the board counts and colours by what is mine now and what is snoozed"
```

Verification set: `npm run test`, `npm run build`, and the one card of Step 8 on `/p/metta` at desktop width. Nothing else needs checking by the implementer.

---

### Task 4: Docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/22-nuna-a1.md`

No review of its own beyond the task review; the Fable final review reads it against the code.

- [ ] **Step 1: `CLAUDE.md`.**
  a) In "Current state", after the "Spegill og saga" bullet, add (with the build date):

  ```markdown
  - Núna A1 (2026-12): data and rules for snooze and answerable actions, migration 0018. An action carries `title`, `advice`, `kind` (`check`, `yesno`, `text`), an answer and a snooze day; a card carries a snooze day. `lib/snooze.ts` and `lib/mine.ts` hold the rules and `boardToday` computes them once per board load: a snoozed card is stone and counts as "í bið", coral and the "hjá þér" pill follow the viewer's lines in `mineNow`. Nothing can be clicked yet (plans B and C). See `docs/progress/22-nuna-a1.md`.
  ```

  b) Add `docs/progress/22-nuna-a1.md` to the sentence that starts "Open items are listed in".
  c) In "Folder structure", in the `lib/` comment, after `status (buckets, wire mode, names)` add `, snooze (snooze day rules, the snoozed card), mine (the viewer's lines now, boardToday), actions (title, body and advice of an action)`.
  d) In "hg_ tables", extend the `hg_actions` entry with `since 0018 also title, advice, kind, answer, answer_text, snoozed_until, snooze_reason, handled_at, handled_by`, the `hg_items` entry with `and since 0018 snoozed_until and snooze_reason (silent like keywords)`, and the `hg_projects` entry with `answer_moves_item (0018)`.
  e) In "Migrations", add a bullet for `0018_hg_snooze_answers` in the style of the others: how it was applied and on which date, the triggers by name, that `npm run smoke:hg` scenario 16 covers it, and that the person branch of `hg_action_answered` is covered by the probe in the plan, not the smoke (the smoke user is the service user).
  f) In "Key Patterns", after "Status is stored, not computed.", add:

  ```markdown
  - **Snooze is a day, and what is "mine now" is computed.** `snoozed_until` on an action or a card is a UTC day; the row is active again on that day, with no write. A card is also snoozed when it waits on someone who owns an open action on it, every open action on it is snoozed and no question is open (`itemSnooze`): that part is computed, never stored, so no path can leave a card visible with everything on it snoozed. `mineNow` lists the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them; coral, the "hjá þér" pill and the chip on the card all read it through `boardToday`. No rule reads the clock: the day is passed in. Database side (0018): a person's answer hands the card to the service user when they have nothing else open on it (`hg_projects.answer_moves_item`, on for metta only), and new work wakes a snoozed card.
  ```

- [ ] **Step 2: `docs/progress/22-nuna-a1.md`**, in the shape of `docs/progress/20-radathak.md`: what was built, the migration and how it was applied, reviews (filled in by the controller from what the reviews said), what Heimir checks (nothing: no visible change until plan B), open items.

- [ ] **Step 3: Commit.** `git commit -m "docs(vinnubord): núna A1, snooze and answer data and rules"`

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Vercel deploys main. The migration is already applied and is compatible with the code on main before the merge (new columns only, `select('*')` everywhere).

## Huginn writes (the controller, not an implementer)

There is no `.huginn-project` file in this repo, so every command carries `--project metta`. The plan row id is `f4640ccc`.

- At the start: `node cli/huginn.mjs plan set f4640ccc --project metta --status building`.
- After the merge: `node cli/huginn.mjs file add 03a9bf9a docs/progress/22-nuna-a1.md --project metta --repo-path docs/progress/22-nuna-a1.md --note "Núna A1: hvað var byggt, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `node cli/huginn.mjs plan set f4640ccc --project metta --status done`. The card goes to "Tilbúið til byggingar" by itself while plan A2 is todo.
- Last, after `plan set ... done` (the trigger clears the card's next step and prompt): write the next step and the prompt for the next plan on the card, verbatim from `docs/superpowers/plans/2026-12-07-nuna-prompts.md`, with `item set 03a9bf9a --project metta --status ready --next-step ".." --next-prompt-file <file>`.
- If the build changed an interface plan A2 reads (a name or signature in the Interfaces blocks), say so in the card summary.
