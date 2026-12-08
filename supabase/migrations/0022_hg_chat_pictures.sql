-- 0022_hg_chat_pictures
-- A picture pasted or chosen into a chat message is an hg_files row that
-- points at its message (spec 2026-12-08-oskir-eftir-profun-design.md, 5.7).
-- Additive only. Such a row is no document: it logs no file event here, and
-- the web and the CLI leave it out of every file list and count.

alter table hg_comments add constraint hg_comments_id_project_key unique (id, project_id);

alter table hg_files add column comment_id uuid;

alter table hg_files
  add constraint hg_files_comment_id_fkey
    foreign key (comment_id, project_id) references hg_comments (id, project_id) on delete cascade,
  add constraint hg_files_comment_check check (comment_id is null or repo_path is null);

create index hg_files_comment_idx on hg_files (comment_id);

-- 1. A picture lives on the card of its message and never changes message, and
-- a document never becomes a picture. Runs as the caller: a participant can
-- read hg_comments. A message on a module has no card and takes no picture.
create or replace function hg_files_comment()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_item uuid;
begin
  if tg_op = 'UPDATE' then
    new.comment_id := old.comment_id;
    if old.comment_id is not null then
      new.item_id := old.item_id;
    end if;
    return new;
  end if;
  if new.comment_id is null then
    return new;
  end if;
  select c.item_id into v_item
    from hg_comments c
   where c.id = new.comment_id and c.project_id = new.project_id;
  if not found then
    raise exception 'hg: comment_id is not a message of this project' using errcode = '22023';
  end if;
  if v_item is null or v_item is distinct from new.item_id then
    raise exception 'hg: comment_id is not a message on this card' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function hg_files_comment() from public, anon, authenticated;

create trigger hg_files_comment_trg
  before insert or update on hg_files
  for each row execute function hg_files_comment();

-- 2. Events: a picture in a message logs no file event, its message's comment.added is enough. Otherwise as in 0020.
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
    if new.comment_id is not null then
      -- A picture in a message is no document (0022).
      null;
    elsif tg_op = 'INSERT' then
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
