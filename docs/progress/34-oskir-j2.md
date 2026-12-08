# 34. Óskir J2: an own change shows at once

Plan: `docs/superpowers/plans/2026-12-08-oskir-j2-eigin-breyting.md`. Spec: `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, sections 4 and 5.3. Huginn card `03a9bf9a`, plan row `65b76580`. No migration. Plan J2 of six, after J1 in the chain J1, J2, J5, J6.

## What was built

When the viewer answers, ticks, snoozes, moves or writes something, the screen shows it as soon as the database has taken it, instead of 2 to 4 seconds later when the next board load lands.

- A timing script (Task 1): `npm run timing:hg` (`scripts/hg-timing.mjs`) signs in as the smoke user, makes its own card with five actions in metta, times three answers from the mine list and two snoozes from a card's Staða tab from the click to the updated screen, counts the board loads each one starts (by its `hg_rulings` reads) and deletes the card at the end. `SITE` picks the site, default the local preview on 4173.
- Rules for rows a browser wrote itself (Task 2, `src/vinnubord/lib/localWrites.ts` and `writeBus.ts`, with vitest files): `announce` and `onWrite` are a small in page bus. `applyRows` lays announced rows into a board (a row already in the list is replaced, a new one is appended), `applyWrites` lays the kept writes over a load, `keepWrites` drops the ones a load that began after their answer already holds, and `takesLoad` (in `lib/realtime.ts`) says whether a finished load may be used.
- The panel's writes return and announce their rows (Task 3, `src/vinnubord/lib/api.ts`): `answerAction`, `markActionDone`, `changeAnswer`, `snoozeAction`, `wakeAction`, `moveAction`, `snoozeItem`, `wakeItem`, `updateItem`, `addComment`, `addActionComment` and `answerQuestion` ask for the row back with `.select('*')` and announce it only after the write returned without an error. A write whose trigger can move the card (an answer, a tick, a changed answer, a new owner, an answered question) reads the card row after it and announces both rows in one call, so the trigger rules are never copied into the web. `changeAnswer` announces nothing for its reopen unless the second write fails. The signatures are unchanged, so no caller changed.
- The board hook lays them in (Task 4, `src/vinnubord/hooks/useBoardData.ts`): it subscribes to the bus, lays an announced row into `data` at once and keeps it with the time its answer came. A load that began before that time gets the row laid over its result; a load that began after it drops it. A finished load is used when it is newer than the last one used, also while a newer one is on its way (`takesLoad`), and the requests of an earlier project or mount are void (`voidRef`). `loadBoard` and the realtime channel logic are untouched.
- The edit form of a changed answer ends when the row reads open (Task 5, `editStage` in `src/vinnubord/lib/actionEdit.ts`, used by `ActionReader.tsx`): it gives `form`, `open` or `none` from `editing`, `reopened` and the row, so "Hætta við" is never offered over an answer the database no longer holds, whoever opened the row (ruling R5 of plan J1).
- A refused write never leaves the screen against the database (fix after the final review): `writeAnswer`, `snoozeAction` and `moveAction`, guarded on an open action, read the true action row (and its card when it is closed) and announce it before they fail with "Handtakið er þegar afgreitt.", and `changeAnswer` then announces no reopened row over it. The reader ends an edit whose reopen landed once the writes are done and the row reads closed (`endsEdit` in `actionEdit.ts`), so the closed view shows the true answer instead of a plain form every send of which would be refused.

1054 vitest tests, `npm run build` green.

## Rulings

- Port 4173 was held by another worktree's preview, which must not be stopped. The timing runs and the walk ran against a local preview on port 4174 (`npx vite preview --port 4174 --strictPort`, `SITE=http://localhost:4174`). Cost if wrong: none, `SITE` is the script's own knob.
- The progress doc is number 34, the next free number at build time.
- The walk runs as a headless Playwright script under `.superpowers/` (gitignored, not committed), signed in as the service user C the way `scripts/hg-timing.mjs` signs in. Cost if wrong: none, nothing of it ships.
- To prove "at once", the walk held every board load (its `hg_rulings` read) for 3 seconds during each timed click, so a state seen inside that window can only come from the announced row, and it polled the page each frame. Cost if wrong: none, the hold is in the walk only.
- The desktop walk ran twice, the second time after a fix to the walk script. Before the second run the five scratch actions and the card snooze on the scratch card `ab6c6e26` were reset with a direct update as the service user. Cost if wrong: none, the rows are scratch.

## Walk (Task 6)

On the worktree's preview (port 4174) at 1440 by 900 and 390 by 844, signed in as the service user C, on the scratch card `ab6c6e26` "Prófanir: eigin breyting J2" (created waiting on C) with two `text`, one `yesno` and two `check` actions owned by C. All nine items passed at 1440 by 900, and items 1 to 3 passed at 390 by 844 on the second `text` and the second `check` action. "At once" below is the time from the last response of the write (the write, and the card read where there is one) to the state on screen, with every board load held, so no load had finished. The items ran in the order 1, 2, 8, 9, 3, 4, 5, 6, 7, because 8 and 9 use the action of item 2.

1. The `text` action answered in the reader: the closed view stood 30 ms after the card read returned (373 ms from the click), and the number on "Hjá þér núna" read 15 instead of 16 in the same moment. Phone: 27 ms, 14 to 13.
2. "Breyta svari" (the field held `Fyrsta svar`), `Nýtt svar`, "Senda svar": the closed view read `Nýtt svar` 26 ms after the card read returned (the two updates and the card read, 424 ms from the click). The number on "Hjá þér núna", read every 50 ms from before the click until then, stayed 15 in all 79 reads; the card's chip, which counts the same open actions as its Staða tab, stayed "4 hjá þér"; `Fyrsta svar` was never seen after the send. The Staða tab then listed the action in the folded done group. Phone: 24 ms, the number stayed 13, the chip "2 hjá þér".
3. A `check` action on the card's Staða tab ticked: the row stood in the folded done group 26 ms after the card read returned; unticked, it stood in the open list again 26 ms after the update returned. Phone: 23 ms and 22 ms.
4. A message in the card's chat: the bubble stood when the field cleared, 23 ms after the insert returned. A note in an action's thread: the same, 26 ms. "Fresta spjaldi", "Eftir viku": the tab read "Frestað til ..." 33 ms after the update returned; "Taka upp núna" brought "Fresta spjaldi" and "Bíður utanaðkomandi" back 27 ms after it.
5. With the page open, `node cli/huginn.mjs comment add ab6c6e26 --project metta --body "Prófun J2 úr tólinu"` in a terminal: the message showed 2.1 seconds after the command returned, with no reload.
6. The project switched to fastaust in the top bar and back: 108 cards on metta, 45 on fastaust, no title shared. The card titles, read every 50 ms through both switches (179 reads), never held a card of the other project, and the dot read Lifandi on both. The settings page and back: 115 reads, no fastaust card, the metta board with its 108 cards and Lifandi.
7. The browser offline (`context.setOffline(true)`), "Já" on the `yesno` action: "Gat ekki vistað svarið.: TypeError: Failed to fetch" stood under the answer area and the action stayed open. Online again, "Já" closed it.
8. The second write of a changed answer failed: on the action of item 2, "Breyta svari", `Annað svar`, the second `PATCH` of `hg_actions` aborted by the script. "Senda svar": "Gat ekki vistað svarið.: TypeError: Failed to fetch" stood in the answer area; read 24 ms later with every load held, the ordinary form stood with `Annað svar` in the field, "Fresta" and "Færa á" were there, "Hætta við" and "Svarið var" were not, the bar read "Handtak 1 af 5", and the number on "Hjá þér núna" read 16 instead of 15. With the route gone, "Senda svar": the closed view read `Annað svar` and the number was 15 again.
9. The reopen landed but its answer never reached the browser: "Breyta svari", `Þriðja svar`, the first `PATCH` sent on and its response thrown away. "Senda svar": "Gat ekki uppfært aðgerðina.: TypeError: Failed to fetch" stood, and 2.6 seconds later, when the load that followed had landed, the reader showed the ordinary form with `Þriðja svar` kept and without "Hætta við". With the route gone, "Senda svar": the closed view read `Þriðja svar`.

"Færa á" was not walked: a pick would put a scratch action on Heimir's or Árni's list. `moveAction` announces the same two rows as an answer. The card was then dropped (`item set --status dropped --force`). The screenshots are in the worktree's `.superpowers/j2-walk/`, not committed.

## Measurement

`npm run timing:hg` against the local preview on port 4174, two runs before the change (Task 1) and two after it (Task 6). Milliseconds from the click to the updated screen; the loads each one started in brackets.

| Run | Answer 1 | Answer 2 | Answer 3 | Snooze 1 | Snooze 2 |
| --- | --- | --- | --- | --- | --- |
| Before, run 1 | 2651 (1) | 3194 (1) | 2710 (1) | 4076 (2) | 2559 (1) |
| Before, run 2 | 2636 (1) | 2142 (1) | 3188 (1) | 3095 (1) | 3539 (2) |
| After, run 1 | 1165 (1) | 1160 (1) | 1150 (1) | 474 (1) | 974 (2) |
| After, run 2 | 1159 (1) | 1152 (1) | 1158 (1) | 383 (2) | 349 (2) |

The after outputs as printed: run 1 `answer ms: 1165, 1160, 1150 (loads started: 1, 1, 1)` and `snooze ms: 474, 974 (loads started: 1, 2)`; run 2 `answer ms: 1159, 1152, 1158 (loads started: 1, 1, 1)` and `snooze ms: 383, 349 (loads started: 2, 2)`. The six answers all near 1150 ms point at the script's wait, not the screen: the script waits with Playwright's `waitFor`, whose checks grow further apart while it waits. The walk, which checks each frame, read an answer in the reader at 373 ms from the click and 30 ms after the card read returned. The loads still start, as before: they bring the events, unread marks and everything else a trigger writes.

## What Heimir checks

1. As himself in his own browser: answer one action, snooze one and write one message, among them an answer whose action is his last on the card, so the card moves to Claude. Whether the wait after the click is gone: the change should stand as soon as the click is done, with the card gone from "Hjá þér núna" at once.
2. "Breyta svari" and a new answer: the new answer stands at once and the old one is not seen again (ruling R5 of plan J1).
3. An action handed on with "Færa á" leaves his list at once.

## Open

1. Carried over from `docs/progress/32-oskir-j1.md`: "Hætta við" sits on its own line on a 390 px phone (ruling R6 of plan J1).
2. Carried over from `docs/progress/32-oskir-j1.md`: the reader's bar reads the closed state above the locked form for the moment of a changed answer's second write.
3. `scripts/hg-timing.mjs` waits with `waitFor`, so an answer reads near 1150 ms though the screen changed sooner (see Measurement). Waiting with `page.waitForFunction` polling each frame would give the true time.
4. Live residue: the walk left four chat messages (two of them from the CLI), a thread note, answers and history events on the dropped scratch card `ab6c6e26`. Never unread for anyone else; harmless if left.
