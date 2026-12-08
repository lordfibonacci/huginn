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
