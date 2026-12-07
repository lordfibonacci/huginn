# 22. Núna A1: data and rules for snooze and answerable actions

Plan: `docs/superpowers/plans/2026-12-07-nuna-a1-gogn-og-reglur.md`. Huginn card `03a9bf9a`, plan row `f4640ccc`. Migration 0018.

## What was built

Data and rules only. Nothing can be clicked yet: the buttons come in plans B and C, the CLI in plan A2.

- Migration `0018_hg_snooze_answers`: an action gets `title`, `advice`, `kind` (`check`, `yesno`, `text`), `answer`, `answer_text`, `snoozed_until`, `snooze_reason`, `handled_at`, `handled_by`. A card gets `snoozed_until` and `snooze_reason` (silent like keywords). `hg_projects.answer_moves_item` (on for metta only).
- `src/vinnubord/lib/snooze.ts`: the snooze day rules and `itemSnooze`, the computed snoozed card (it waits on someone who owns an open action on it, every open action on it is snoozed, no question is open). Never stored.
- `src/vinnubord/lib/mine.ts`: `mineNow` (the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them) and `boardToday`, which computes the rules once per board load. No rule reads the clock: the day is passed in.
- `src/vinnubord/lib/actions.ts`: title, body and advice of an action.
- `countBucket(item, day)` in `status.ts`: `null` for a closed card, `parked` for a parked or snoozed open card, then `mine` for a card in `day.mine`, otherwise by status.
- Card tone: a snoozed card is stone with "Frestað til". Coral, the "hjá þér" pill and the chip on the card all read `day.mine` through `boardToday`. A build ruling: every open card in the viewer's `day.mine` is coral, not only waiting cards, because spec 6 says the coral tone and the pill follow `mineNow` lines and no other rule.
- Database side: a person's answer hands a card that is waiting on them to the service user when they have nothing else open on it (`answer_moves_item`), and new work (an action, a question, a plan entering building or done) wakes a snoozed card.

781 vitest tests, `npm run build` green, `npm run smoke:hg` printed `ok 16/16`.

## The migration

Applied through the MCP `apply_migration` on 2026-12-07 (the connector did not decline it). Triggers: `hg_actions_zfields_trg` (before insert or update, `hg_actions_fields`), `hg_actions_answered_trg` (after update, `hg_action_answered`), `hg_items_snooze_trg` (before update, `hg_items_snooze`), and the wake triggers `hg_actions_wake_trg` (after insert), `hg_questions_wake_trg` (after insert) and `hg_plans_wake_trg` (after update of status), all running `hg_wake_item`. `hg_touch_updated_at`, `hg_log_event` and `hg_unread` are redefined. The count query after the apply gave closed_unhandled 0, metta true, fastaust false.

The person branch of `hg_action_answered` is covered by the self rolling back probe in the plan (`PROBE ok 0018`), not by the smoke, because the smoke user is the service user.

## Reviews

- Task 1 (migration), Opus: approved. Two Minor edge cases carried to the final review: a title or advice edit on a closed action logs `action.updated` without a stamp (unreachable today), and an action inserted already closed by a person never hands the card over (no path does that).
- Task 2 (rules), Sonnet: approved. One Minor: `actionParts` strips the Ráðlegging paragraph before counting paragraphs, so a body of one heading plus an advice paragraph gives the same text as title and body.
- Task 3 (board), Opus: approved with one Important against spec 6 (coral only on waiting cards), fixed in one round (bc50447) and re-reviewed clean. One Minor: the label "Bíður þín" reads `waiting_on` while the tone reads `day.mine`, which can disagree in a rare edge.
- Task 4 (docs), Sonnet: clean.
- Final review of the branch, Fable: ready to merge with fixes, docs only Important (what Heimir sees) plus minors; fixed in one wave, re-reviewed.

## What Heimir sees

Two things change for him without any new button.

- The hand over is live on metta since the apply (12:56 UTC 2026-12-07) and works with today's check box: `markActionDone` in `src/vinnubord/lib/api.ts` closes the action as the person, so when Heimir ticks his last open action on a card that waits on him, `hg_action_answered` moves the card to "Svarað, bíður Claude". Unticking does not move it back. Spec 13.2 lists this as a decision he has not seen specifically.
- After the merge coral follows `mineNow`. Counted on live metta for Heimir: the "hjá þér" pill stays 35, coral cards go from 33 to 35 (two cards that wait on someone else and carry his open action turn coral). A card with only a question to him would join the pill, a parked card with his action would leave it (none today).

A snoozed card would also show stone with "Frestað til", but nothing can snooze one until plan B.

## Open

1. The final review triaged the task review minors above: the ones it fixed are done, the rest are listed below.
2. Plan A2 (CLI) is next.
3. O1, plan B: the search index (`src/vinnubord/lib/search.ts`) reads only the action body; once sessions write title and advice, an action's heading is not searchable. One line plus a test.
4. O2, plan B: the label "Bíður þín" reads `waiting_on` while the tone reads `day.mine`, and from the merge a coral card can read "Bíður Árni" (two cards on metta today). Decide the label rule where plan B adds the back mark to cards.
5. O3, plan B: the day comes from the per load clock; a board left visible and focused over midnight with no data change keeps yesterday's snoozes until the next change.
6. O4, next migration: rename `hg_actions_answered_trg` to `hg_actions_move_ball_trg` so it fires after `hg_actions_log_event_trg` (history shows `item.status` before `action.done` today; 0003 named the question trigger that way on purpose). Not worth a 0018b alone.
7. O5, plan B (next smoke change): scenario 16 does not assert the question wake, the plan wake, park or close clearing a snooze, or `hg_unread` skipping the four kinds.
8. O6, live residue: the Task 3 board check left two history events (`item.snoozed`, `item.woken`, actor C, 2026-12-07 13:07 UTC) on card 45e5863b "Kennsla: Áhættumat". Never unread; the history tab shows them as other kinds until plan B names them. Deleting them is a delete on the live DB and needs Heimir's go; harmless if left.
9. Kept earlier minors that can wait: (a) a title or advice edit on a closed action logs `action.updated` without moving `updated_at` (unreachable, no path edits a closed action); (b) an action inserted already closed by a person never hands the card over (no path does that); (c) `actionParts` strips the Ráðlegging paragraph before counting paragraphs, so a heading plus an advice paragraph gives the same text as title and body (plan B's reader leaves the body out when it equals the title); (d) a cosmetic indent in the factory lines of `recent.test.ts` and `panel.test.ts`.
