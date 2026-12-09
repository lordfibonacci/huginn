-- 0023_hg_plan_prompt_needs
-- Every plan can carry its own build prompt, the plans of the same card it
-- needs done before it starts, and a hold: the reason it must not start yet
-- (spec 2026-12-09-prompt-a-hvert-plan-design.md). Additive only. No trigger
-- changes: hg_log_event logs a plan on insert and on a status change only, so
-- a prompt, needs or hold write logs nothing, and hg_plan_moves_item fires on
-- status only.

alter table hg_plans add column prompt text;
alter table hg_plans add column needs uuid[] not null default '{}';
alter table hg_plans add column hold text;
