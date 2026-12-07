# 22. Núna A1: data and rules for snooze and answerable actions

Plan: `docs/superpowers/plans/2026-12-07-nuna-a1-gogn-og-reglur.md`. Huginn card `03a9bf9a`, plan row `f4640ccc`. Migration 0018.

## What was built

Data and rules only. Nothing can be clicked yet: the buttons come in plans B and C, the CLI in plan A2.

- Migration `0018_hg_snooze_answers`: an action gets `title`, `advice`, `kind` (`check`, `yesno`, `text`), `answer`, `answer_text`, `snoozed_until`, `snooze_reason`, `handled_at`, `handled_by`. A card gets `snoozed_until` and `snooze_reason` (silent like keywords). `hg_projects.answer_moves_item` (on for metta only).
- `src/vinnubord/lib/snooze.ts`: the snooze day rules and `itemSnooze`, the computed snoozed card (it waits on someone who owns an open action on it, every open action on it is snoozed, no question is open). Never stored.
- `src/vinnubord/lib/mine.ts`: `mineNow` (the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them) and `boardToday`, which computes the rules once per board load. No rule reads the clock: the day is passed in.
- `src/vinnubord/lib/actions.ts`: title, body and advice of an action.
- `countBucket(item, day)` in `status.ts`: `mine` for a card in `day.mine`, `parked` for a snoozed card, otherwise by status.
- Card tone: a snoozed card is stone with "Frestað til". Coral, the "hjá þér" pill and the chip on the card all read `day.mine` through `boardToday`. A build ruling: every open card in the viewer's `day.mine` is coral, not only waiting cards, because spec 6 says the coral tone and the pill follow `mineNow` lines and no other rule.
- Database side: a person's answer hands the card to the service user when they have nothing else open on it (`answer_moves_item`), and new work (an action, a question, a plan entering a new status) wakes a snoozed card.

780 vitest tests, `npm run build` green, `npm run smoke:hg` printed `ok 16/16`.

## The migration

Applied through the MCP `apply_migration` on 2026-12-07 (the connector did not decline it). Triggers: `hg_actions_zfields_trg` (before insert or update, `hg_actions_fields`), `hg_actions_answered_trg` (after update, `hg_action_answered`), `hg_items_snooze_trg` (before update, `hg_items_snooze`), and the wake triggers `hg_actions_wake_trg` (after insert), `hg_questions_wake_trg` (after insert) and `hg_plans_wake_trg` (after update of status), all running `hg_wake_item`. `hg_touch_updated_at`, `hg_log_event` and `hg_unread` are redefined. The count query after the apply gave closed_unhandled 0, metta true, fastaust false.

The person branch of `hg_action_answered` is covered by the self rolling back probe in the plan (`PROBE ok 0018`), not by the smoke, because the smoke user is the service user.

## Reviews

- Task 1 (migration), Opus: approved. Two Minor edge cases carried to the final review: a title or advice edit on a closed action logs `action.updated` without a stamp (unreachable today), and an action inserted already closed by a person never hands the card over (no path does that).
- Task 2 (rules), Sonnet: approved. One Minor: `actionParts` strips the Ráðlegging paragraph before counting paragraphs, so a body of one heading plus an advice paragraph gives the same text as title and body.
- Task 3 (board), Opus: approved with one Important against spec 6 (coral only on waiting cards), fixed in one round (bc50447) and re-reviewed clean. One Minor: the label "Bíður þín" reads `waiting_on` while the tone reads `day.mine`, which can disagree in a rare edge.
- Task 4 (docs): no review of its own, read by the final review.
- Final review of the branch, Fable: pending (the controller fills this in).

## What Heimir checks

Nothing. There is no visible change until plan B, except that a snoozed card would show stone with "Frestað til".

## Open

1. The two Minor edge cases of Task 1, the Minor of Task 2 and the Minor of Task 3 above, unless the final review fixes them.
2. Plan A2 (CLI) is next.
