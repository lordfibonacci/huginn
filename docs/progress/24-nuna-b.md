# 24. Núna B: handtök á vefnum

Plan: `docs/superpowers/plans/2026-12-07-nuna-b-handtok-a-vefnum.md`. Huginn card `03a9bf9a`, plan row `4632529a`. No migration.

## What was wrong

Núna A1 and A2 put snooze, answer kinds and "hjá þér núna" in the database, the rules and the CLI, but on the web an action was still a long line with a check box: nothing could be answered, snoozed or read in full, and a card that came back from a snooze looked like any other.

## What was built

- `lib/snooze.ts`, `lib/actions.ts`, `lib/history.ts` and `lib/api.ts`: `snoozeChoices`, `addDays`, `groupActions`, `answerView`, `paragraphs`, and the writes `answerAction`, `snoozeAction`, `wakeAction`, `snoozeItem`, `wakeItem`, with history lines for them. Beyond the plan: `answerWords` (one answer text for the row and the reader) and `readerSnooze` (the card's own snooze wins in the reader).
- `ActionList` draws one short row per action (check box with a 44 px target, owner, title from `actionParts`, kind pill, who and when), grouped as active, snoozed and closed. A click opens `ActionReader`, which takes the panel's place like `FileReader`: title, text, advice, and the answer area (Gert for a `check`; Já and Nei with an optional note for a `yesno`; an answer field and Senda svar for a `text`; "Breyta svari" on a closed action; Fresta). The answer of a closed action wraps, keeps its line breaks and scrolls in its own box (`.hg-ar-closed`), and after a sent answer the controls stay locked until the action shows closed.
- `SnoozeMenu` (tomorrow, a week, a month, or a day picked; on the card also "Í bið, enginn dagur") on an action and on the card; `ItemSnooze` snoozes or wakes the card ("Taka upp núna"; the reader's button for a snoozed card is "Taka spjaldið upp núna"). The menu returns focus to its button after a pick and on Esc, which closes only the menu; the card menu scrolls itself into view when it opens.
- `BoardPage` holds `readerActionId`; the action reader also widens the panel for `Board` and `Toast` (`panelWide`) and counts as a reader for the list button and Ctrl+F. Esc closes the action reader, then the file reader, then the panel.
- A card whose snooze day has come shows "Komið aftur" (`.hg-card-back`).
- Strings: `vinnubord.panel.act.*` (with `wroteAnon` for an action without a known writer), `vinnubord.card.back`, the six history keys and `actionFields` title, advice and kind, written by hand in `en.json` and `is.json` and pinned in `.is.cache.json` (gitignored, per machine).
- `.hg-act-check` (a label around the check box) gives it a 44 px target and `--hg-snooze-item-h` is `var(--hg-touch)`.
- `scripts/hg-shots.mjs` takes `12-action-row` and `13-action-reader` in all three views (phone, tablet, tabletLand), read only; only the phone run was executed for this plan.

847 vitest tests, `npm run build` green.

## Rulings

- R1: the cache `.is.cache.json` is gitignored, so the worktree got a copy of main's file, the implementers edited that copy, and after the merge it is copied back to main's checkout. If wrong, a later translate run retranslates the new keys and loses the hand Icelandic.
- R2: `t('act.x')` in the plan means the key `vinnubord.panel.act.x`.
- R3: the check box gets a label wrapper `.hg-act-check` that is at least 44 px (`--hg-touch`), and `--hg-snooze-item-h` is `var(--hg-touch)`. The plan's own rule on touch targets and the spec outrank the plan's verbatim CSS.
- R4: a closed row names who closed it (`done_by`, else the owner) and a text answer shows once as "Svar: <text>"; the reader's answer area follows the row.
- R5: the reader offers "Taka spjaldið upp núna" whenever the card's own snooze is active, also when the action is snoozed too. Spec 6 says "í staðinn" and outranks the plan's action-first order.

## Reviews

- Task 1 (helpers and writes), Sonnet build and review: clean.
- Task 2 (strings and styles), Sonnet build and review: clean.
- Task 3 (rows, snooze menu, card snooze), Opus build, Opus review: one Important (the plan's 22 px check box, no 44 px target) and six Minor; one fix round (R3), Sonnet re-review clean.
- Task 4 (the action reader), Opus build and review: clean; reopened for R5, one fix round, Sonnet re-review clean.
- Task 5 (card back mark), Sonnet build and review: clean.
- Task 6 (screenshots and docs): read by the final review.

## What Heimir checks

1. On huginn.pro open a card with a handtak of his, read it in the reader, press Fresta and "Taka upp núna" on one.
2. On his phone: "Velja dag" in the Fresta menu commits on the first tap in the iOS date picker; check that this is what he wants.
3. On his phone: type a note on a text answer and check that the answer buttons are not covered by the keyboard (the iOS keyboard is the only thing Claude cannot test).

## Open

Deferred minors, one line each:

1. `answerAction` and `snoozeAction`, guarded by `done_at` null, succeed silently with zero rows when someone closed the action first (the brief asked for it).
2. `snooze.test.ts` lacks the leap year clamp and the December to January roll.
3. `history.ts` hardcodes the `Já` and `Nei` params (the brief asked for it).
6. The `aria-label` on `.hg-act-open` hides the meta line from screen readers (plan).
7. `SnoozeMenu` has no outside click close (Esc closes it since the final fix round).
9. The date field of "Velja dag" commits the first complete date on change (plan).
10. `ItemSnooze` builds the park patch itself, a copy of `statusPatch('parked', null)`.
11. A `div` inside a `button` in the row (plan), and some unused `act` classes and strings.
12. The `.hg-act-check` negative margin overlaps the open button by 1 px.
13. `readerActionId` stays set after the open action is deleted (the Ctrl+F guard), as `readerFileId` does.
15. `act.by` renders "Name, " when `done_at` is null (defensive only).
17. `cards.test.ts` lacks the two day boundary cases and the future date case.
18. A card whose own snooze day is today but that is snoozed by rule (b) shows both "Frestað til" and "Komið aftur".

Also open: a typed answer or note is lost on Til baka, because the reader unmounts.

Fixed in the final fix round and so off this list: 4 (literals, now `--hg-ar-answer-pad-bottom` and `--hg-snooze-item-gap`), 5 (`--hg-act-pad` and the dead `.hg-act-when|edited|cancel-mark` rules removed), 7 in part (Esc), 8 (the card menu scrolls into view), 14 (Esc closes only the menu), 16 (the note toggle is 44 px tall).
