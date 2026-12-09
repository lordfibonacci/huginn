# 39. Saga nýjast efst: the Saga tab reads newest first, the rest behind "Sjá fleiri"

Plan: `docs/superpowers/plans/2026-12-09-saga-nyjast-efst.md`. Spec: `docs/superpowers/specs/2026-12-09-saga-nyjast-efst-design.md`. Huginn card `b87b82b4`. No migration. Small task profile: designed, built, reviewed and pushed in one session.

## What was built

The Saga tab of a card listed every event and comment of the card, oldest first, so the latest news was at the bottom of a long list. Now it reads newest first and draws the newest 15 entries. Under the list the button "Sjá fleiri (n eldri)" adds 15 older entries per press, says how many are left, and is gone when everything shows. Another card starts over at 15.

- Task 1 (74a82f2, review fix dd40104): `itemHistory` in `lib/history.ts` returns the timeline newest first, as the exact mirror of the old order. `HISTORY_PAGE` (15) and the pure `historyWindow` cut it to what shows, and `HistoryTab` holds how many show. The button is `.hg-hist-more`, the copy `vinnubord.history.more`.
- Task 2: this doc and `CLAUDE.md`.

Only the drawing is cut. The panel still reads every event of its card once when it opens, and `mergeItemEvents` stays oldest first for "Fyrri bið".

## Rulings

1. Review, Minor, rejected: after the last press the button is gone and focus falls back to the document, and no press announces the new entries to a screen reader. Kept as the spec has it. Tab goes on to the chat field from where the button was, and moving focus into the list would add focus state and a focus style to the list rows for the three people who use the board.
2. Review, Minor, fixed (dd40104): two tests more for the order. Inside one millisecond the newer microsecond is first once the events come through `mergeItemEvents`, and at an equal time a comment shows above the event.
3. `npm run translate` wrote "Sýna meira ({{count}} eldri)" for the new key. The line in `is.json` was changed by hand to "Sjá fleiri ({{count}} eldri)", the text Heimir approved. The gitignored cache still holds the script's text. The hand edit stays as long as the English text is unchanged and the key is in this machine's cache: check the `is.json` diff after every translate run.
4. The plan said 1131 tests after Task 1. Its own text has three new `historyWindow` tests, not four, so 1130 was right. The plan is corrected.
5. The implementer wrote the tests and the code in one pass and did not see the tests fail first. Accepted: the three order tests assert the opposite of what the old tests asserted on the old code, so they cannot pass without the change.
6. Final review, Minor, rejected: inside one millisecond a comment sits above an event whatever the microseconds say, because `itemHistory` compares milliseconds and lists events before comments. The old order had the same blind spot, and the approved design is its exact mirror.

## Walk

On a local preview at 1366 by 900, as the smoke user, the one off walk of the plan (Task 1, Step 8) printed:

```
ok   a card with more than 15 history entries was found
ok   15 entries show at first: 15
ok   the button reads "Sjá fleiri (n eldri)": Sjá fleiri (27 eldri)
ok   a press adds up to 15 older entries: 30 of 30
ok   the button is gone when everything shows
ok   every entry shows once: 42 of 42
ok   the oldest entry is the creation of the card
ok   another card shows at most 15 entries: 3
ok all
```

The button sits centred under the list, 12 px (`--hg-history-gap`) below the last entry, clear of the chat field. 1132 vitest tests pass (1127 before: three for `historyWindow` and two for the order), `npm run build` green.

## For Heimir to try

1. Open a card with a long history, for example "Kennsla: Áhættumat", and the Saga tab. The newest entry is on top and 15 lines show.
2. The button under the list says how many older entries there are. A press adds 15 and the number goes down. When everything shows the button is gone and the last line is "stofnaði verkið".
3. Open another card and its Saga tab. It starts at 15 again.
