-- 0019b_hg_thread_fixes
-- Fixes to 0019 from the task review. Additive only: two functions redefined.
-- 1. A deleted question no longer leaves a reply pointing at nothing, and a
-- thread message cannot be moved to another card.
-- 2. reopened_at cannot be supplied on insert either.

-- 1. hg_comments_reply_to_fkey is on delete set null. Postgres carries that out
-- as an UPDATE that sets reply_to to null on the replies, and this trigger fires
-- on it. Freezing reply_to there would put the deleted id back and skip the
-- foreign key check, so a null reply_to is kept when the row old.reply_to named
-- is gone. Any other change to reply_to is still undone. A message in an action
-- also keeps its item_id and module_id. Runs as the caller.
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
    if not (new.reply_to is null and old.reply_to is not null and not exists (
              select 1 from hg_comments c where c.id = old.reply_to)) then
      new.reply_to := old.reply_to;
    end if;
    if old.action_id is not null then
      new.item_id := old.item_id;
      new.module_id := old.module_id;
    end if;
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

revoke execute on function hg_comments_thread() from public, anon, authenticated;

-- 2. reopened_at: stamped when a closed action is reopened, never written by a
-- caller, on insert or update. Otherwise as in 0019.
create or replace function hg_actions_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service uuid := hg_service_user(new.project_id);
begin
  -- reopened_at is written only here: never on insert, and on update only
  -- by the reopen stamp below.
  if tg_op = 'UPDATE' then
    new.reopened_at := old.reopened_at;
  else
    new.reopened_at := null;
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
