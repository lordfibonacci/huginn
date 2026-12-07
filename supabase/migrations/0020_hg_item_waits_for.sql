-- 0020_hg_item_waits_for
-- A card snooze can name who outside Huginn the card waits on
-- (spec 2026-12-07-bid-eftir-utanadkomandi-design.md). Additive only. The
-- name has a meaning only while snoozed_until runs; the web and the CLI
-- write it with every card snooze, null for a plain one.

alter table hg_items add column waits_for text;

alter table hg_items
  add constraint hg_items_waits_for_check check (
    waits_for is null or (waits_for = btrim(waits_for) and waits_for <> '' and char_length(waits_for) <= 80));

-- 1. The name goes with the snooze: cleared with the reason. Otherwise as in 0018.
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
    new.waits_for := null;
  end if;
  return new;
end;
$$;

-- 2. The name is silent like the snooze: no updated_at, no updated_by. Otherwise as in 0018.
create or replace function hg_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_table_name = 'hg_items'
     and to_jsonb(new) - 'pos_x' - 'pos_y' - 'updated_at' - 'updated_by' - 'analyse_lock_until' - 'keywords' - 'snoozed_until' - 'snooze_reason' - 'waits_for'
       = to_jsonb(old) - 'pos_x' - 'pos_y' - 'updated_at' - 'updated_by' - 'analyse_lock_until' - 'keywords' - 'snoozed_until' - 'snooze_reason' - 'waits_for' then
    new.updated_at := old.updated_at;
    new.updated_by := old.updated_by;
    return new;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- 3. Events: item.snoozed carries waits_for when it is set. Otherwise as in 0019.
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
                jsonb_strip_nulls(jsonb_build_object('until', new.snoozed_until, 'reason', new.snooze_reason, 'waits_for', new.waits_for)));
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
