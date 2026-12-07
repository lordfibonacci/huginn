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

-- 7. Events: snooze and wake, and the answer on action.done.
create or replace function hg_log_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fields text[] := '{}';
  v_item uuid;
begin
  if tg_table_name = 'hg_items' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.id, new.module_id,
              coalesce(v_uid, new.created_by), 'item.created', '{}');
    else
      if new.status is distinct from old.status
         or new.waiting_on is distinct from old.waiting_on then
        insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.id, new.module_id,
                coalesce(v_uid, new.updated_by), 'item.status',
                jsonb_build_object('from', old.status, 'to', new.status,
                                   'waiting_on', new.waiting_on,
                                   'waiting_on_from', old.waiting_on));
      end if;

      if new.title is distinct from old.title then
        v_fields := array_append(v_fields, 'title');
      end if;
      if new.summary is distinct from old.summary then
        v_fields := array_append(v_fields, 'summary');
      end if;
      if new.body is distinct from old.body then
        v_fields := array_append(v_fields, 'body');
      end if;
      if new.module_id is distinct from old.module_id then
        v_fields := array_append(v_fields, 'module_id');
      end if;
      if new.tags is distinct from old.tags then
        v_fields := array_append(v_fields, 'tags');
      end if;
      if new.next_step is distinct from old.next_step then
        v_fields := array_append(v_fields, 'next_step');
      end if;
      if new.next_prompt is distinct from old.next_prompt then
        v_fields := array_append(v_fields, 'next_prompt');
      end if;

      if cardinality(v_fields) > 0 then
        insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.id, new.module_id,
                coalesce(v_uid, new.updated_by), 'item.updated',
                jsonb_build_object('fields', to_jsonb(v_fields)));
      end if;
      if new.snoozed_until is distinct from old.snoozed_until then
        insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.id, new.module_id,
                coalesce(v_uid, new.updated_by),
                case when new.snoozed_until is null then 'item.woken' else 'item.snoozed' end,
                jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason)));
      end if;
    end if;

  elsif tg_table_name = 'hg_plans' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id, v_uid, 'plan.added', '{}');
    elsif new.status is distinct from old.status then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id, v_uid, 'plan.status',
              jsonb_build_object('from', old.status, 'to', new.status));
    end if;

  elsif tg_table_name = 'hg_files' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.uploaded_by), 'file.added',
              jsonb_build_object('name', new.name, 'file_id', new.id));
    elsif new.storage_path is distinct from old.storage_path then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.updated_by), 'file.updated',
              jsonb_build_object('name', new.name, 'file_id', new.id));
    end if;

  elsif tg_table_name = 'hg_questions' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.asked_by), 'question.asked', '{}');
      if new.answer is not null then
        insert into hg_events (created_at, project_id, item_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.item_id,
                coalesce(v_uid, new.answered_by), 'question.answered', '{}');
      end if;
    elsif old.answer is null and new.answer is not null then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.answered_by), 'question.answered', '{}');
    end if;

  elsif tg_table_name = 'hg_actions' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id, v_uid, 'action.added', '{}');
      if new.done_at is not null then
        insert into hg_events (created_at, project_id, item_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.item_id,
                coalesce(v_uid, new.done_by), 'action.done',
                jsonb_strip_nulls(jsonb_build_object('answer', new.answer, 'answer_text', new.answer_text)));
      end if;
    else
      if new.body is distinct from old.body then
        v_fields := array_append(v_fields, 'body');
      end if;
      if new.owner is distinct from old.owner then
        v_fields := array_append(v_fields, 'owner');
      end if;
      if new.payload is distinct from old.payload then
        v_fields := array_append(v_fields, 'payload');
      end if;
      if new.title is distinct from old.title then
        v_fields := array_append(v_fields, 'title');
      end if;
      if new.advice is distinct from old.advice then
        v_fields := array_append(v_fields, 'advice');
      end if;
      if new.kind is distinct from old.kind then
        v_fields := array_append(v_fields, 'kind');
      end if;
      if cardinality(v_fields) > 0 then
        insert into hg_events (created_at, project_id, item_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.item_id,
                coalesce(v_uid, new.updated_by), 'action.updated',
                jsonb_build_object('fields', to_jsonb(v_fields)));
      end if;
      if old.done_at is null and new.done_at is not null then
        if new.cancelled then
          insert into hg_events (created_at, project_id, item_id, actor, kind, data)
          values (clock_timestamp(), new.project_id, new.item_id,
                  coalesce(v_uid, new.done_by), 'action.cancelled',
                  jsonb_build_object('reason', new.cancel_reason));
        else
          insert into hg_events (created_at, project_id, item_id, actor, kind, data)
          values (clock_timestamp(), new.project_id, new.item_id,
                  coalesce(v_uid, new.done_by), 'action.done',
                  jsonb_strip_nulls(jsonb_build_object('answer', new.answer, 'answer_text', new.answer_text)));
        end if;
      end if;
      if new.done_at is null and new.snoozed_until is distinct from old.snoozed_until then
        insert into hg_events (created_at, project_id, item_id, actor, kind, data)
        values (clock_timestamp(), new.project_id, new.item_id, v_uid,
                case when new.snoozed_until is null then 'action.woken' else 'action.snoozed' end,
                jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason)));
      end if;
    end if;

  elsif tg_table_name = 'hg_rulings' then
    if tg_op = 'INSERT' then
      select p.item_id into v_item from hg_plans p where p.id = new.plan_id;
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, v_item, v_uid, 'ruling.added', '{}');
    end if;

  elsif tg_table_name = 'hg_comments' then
    if tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, module_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id, new.module_id,
              coalesce(v_uid, new.user_id), 'comment.added', '{}');
    end if;
  end if;

  return null;
end;
$$;
