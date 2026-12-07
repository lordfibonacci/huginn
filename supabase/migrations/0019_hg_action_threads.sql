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

-- 2. reopened_at: stamped when a closed action is reopened, never written by a
-- caller update. Otherwise as in 0018.
create or replace function hg_actions_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service uuid := hg_service_user(new.project_id);
begin
  -- reopened_at is written only here.
  if tg_op = 'UPDATE' then
    new.reopened_at := old.reopened_at;
  end if;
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
    if tg_op = 'UPDATE' and old.done_at is not null then
      new.reopened_at := now();
    end if;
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

-- 3. Events: comment.added names the action and a question. Otherwise as in 0018.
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
              coalesce(v_uid, new.user_id), 'comment.added',
              jsonb_strip_nulls(jsonb_build_object(
                'action_id', new.action_id,
                'asks', case when new.asks then true end)));
    end if;
  end if;

  return null;
end;
$$;
