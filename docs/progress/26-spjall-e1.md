# 26. Spjall E1: data and rules for chat in an action

Plan: `docs/superpowers/plans/2026-12-07-spjall-e1-gogn-og-reglur.md`. Huginn card `03a9bf9a`. Migrations 0019 and 0019b.

## What was built

Data and rules only. Nothing can be clicked yet: the CLI comes in plan E2, the web chat in plans F1 and F2.

- Migration `0019_hg_action_threads`: a comment can belong to an action (`action_id`), can be a question to the service user (`asks`), and a reply can name the question it answers (`reply_to`). An action gets `reopened_at`.
- `src/vinnubord/lib/thread.ts`: decides from the thread whether an open action waits on Claude (`askOf`) or Claude has answered (`replyOf`). Only messages after `reopened_at` count. Nothing is stored.
- `src/vinnubord/lib/mine.ts`: `mineNow` gives an asked action to the service user as an `ask` line and takes it off its owner's list. `boardToday().asked` marks a card whose owner has asked in everything they could act on.
- Card tone and label: an asked card reads as waiting on Claude. Action messages stay out of the card chat (`cardChat`: comments with no `action_id`).

893 vitest tests (50 files), `npm run build` green, `npm run smoke:hg` printed `ok 17/17`.

## The migrations

Both applied through the MCP `apply_migration` on 2026-12-07 (the connector did not decline either).

- `0019_hg_action_threads`: the columns above, a unique `(id, project_id)` on `hg_actions`, a composite foreign key `(action_id, project_id)` on delete cascade, a foreign key `reply_to` on delete set null, the checks `hg_comments_asks_check` and `hg_comments_reply_check`, the index `hg_comments_action_idx`, and the trigger `hg_comments_thread_trg` (before insert or update, `hg_comments_thread`, security invoker). `hg_actions_fields` is redefined (stamps `reopened_at` when an action reopens) and `hg_log_event` is redefined (`comment.added` carries `action_id` and `asks`).
- `0019b_hg_thread_fixes`: the fixes from the Task 1 review. `hg_comments_thread` is redefined so `reply_to` stays frozen on update except when the comment it named no longer exists, and `item_id` and `module_id` of a thread message are frozen too. Execute is revoked from public, anon and authenticated. `hg_actions_fields` is redefined again so `reopened_at` is null on insert.

Scenario 17 of `npm run smoke:hg` covers both (steps a to j).

## Reviews

- Task 1 (migration): the review found that the `reply_to` freeze broke `on delete set null` (a deleted question left a dangling `reply_to`, which the automatic security review found too) and three smaller holes: a thread message could be moved to another card, `reopened_at` could be set on insert, and the trigger function had no revoke. All fixed in 0019b, re-review clean.
- Tasks 2, 3 and 4 (rules, board): approved on first review.
- Task 5 (docs): no review of its own, read by the final review.
- Final review of the branch, Fable: the controller adds the result after it runs.

## What Heimir checks

Nothing. There is no visible change until plan F1.

## Open

1. Plan E2 (CLI) is next and builds on the names in `thread.ts` and `mine.ts`. The interfaces it reads did not change from the plan.
2. Minor notes kept for the final review: parity compares mine lines by kind and id only; one order test cannot tell reply order from creation order; `freshComment` in `cards.ts` still reads action messages; `hg_actions.item_id` is not frozen in the database (no path moves an action today).
3. The controller adds anything the final review leaves open.
