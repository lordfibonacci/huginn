# 31. Óskir J4: the earlier waits and the whole history of a card

Plan: `docs/superpowers/plans/2026-12-08-oskir-j4-saga-bidar.md`. Spec: `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, section 5.9. Huginn card `03a9bf9a`. Plan J4 of six. No migration.

## What was built

A card remembers who it waited on. Nothing is stored: the panel reads the card's own events when it opens, and the earlier waits are read out of them.

- Rules (`src/vinnubord/lib/history.ts`, `src/vinnubord/lib/waits.ts`): `mergeItemEvents` merges the card's own events by id with the board's newest events, in the order `created_at`, `id`. `pastWaits` turns the `item.snoozed` and `item.woken` events into the earlier waits on someone outside, newest first. A wait ends on its day, or earlier on the day of the next of those events; the same name again before that is the same wait; the wait the card still carries (`waits_for` on the item, with nothing after it) is left out until the card lets go of the name. `waitDays` gives one day for a wait set and ended on the same day, and puts the year on the last day when a wait ended in an earlier year. `PAST_WAITS_SHOWN` is 3. Days are UTC days and today is passed in.
- Read (`src/vinnubord/lib/api.ts`, `src/vinnubord/hooks/useItemEvents.ts`): `loadItemEvents` pages through `hg_events` by `item_id`. `useItemEvents` calls it once when `ItemPanel` opens (the panel is keyed by item id) and again only on "Reyna aftur", never on a realtime refetch of the board: new events come with the board's own list and the merge picks them up.
- Saga tab (`HistoryTab.tsx`): the whole history of the card, not only what is among the board's newest 500 events. While the read runs, and after one that failed, it shows what the board has; after a failure it says so above the rows: "Ekki tókst að sækja alla sögu spjaldsins. Hér sést aðeins það nýjasta." with "Reyna aftur".
- Staða tab (`PastWaits.tsx`, rendered by `ItemSnooze` under its section): "Fyrri bið" with one line per wait, "<nafn>, <frá> til <til>" or "<nafn>, <dagur>", and the reason after it in the muted colour. The three newest show, the rest open with "Sýna allar (n)". The Staða tab never shows an error for the read. A parked or closed card has no "Fyrri bið"; its history is on the Saga tab.
- CSS (`vinnubord.css`): `--hg-waits-gap`, `--hg-wait-pad`, `--hg-wait-gap`, `.hg-waits`, `.hg-waits-list`, `.hg-wait`, `.hg-wait-why`. The section sits `--hg-waits-gap` under the snooze section, so the two snooze menus, which hang from the bottom edge of theirs, open over the list.
- Strings: `vinnubord.panel.act.waitPastHead`, `waitPast`, `waitPastDay`, `waitPastAll` and `vinnubord.history.partial`, written by hand and pinned in `.is.cache.json`.

994 vitest tests in 51 files, `npm run build` green.

## Rulings

- A merged wait whose later snooze has no reason keeps the earlier reason. The walk shows it: the second Karen wait came from a snooze with no reason, then "Ítrekað", and reads "Ítrekað". Cost if wrong: a reason shown that the last writer did not repeat.
- The walk ran in a Playwright script (`.playwright-mcp/walk-j4.mjs`, gitignored, headless Chromium, time zone UTC, signed in like `scripts/hg-shots.mjs`), because the Playwright MCP browser was held by another session. One run per stretch of web steps; after each CLI or SQL step the card was opened in a fresh page, not watched live. Cost if wrong: the realtime arrival of those writes in an open panel was not part of this walk.

## Walk (Task 4)

On the worktree's preview, port 4176 (4173 to 4175 were taken by other previews), route `/p/metta`, signed in as the smoke user, on the scratch card `0b7116e9-0a33-41f8-8183-70a4cf3d841c` "Prófanir: saga fyrri biðar" (created waiting on C). T was 2026-12-08. Steps 1 to 9 at 1440 by 900. Ten of the eleven steps passed in full; step 7 passed on its end state, but its middle reading was not captured.

1. The card opened with "Fresta spjaldi" and "Bíður utanaðkomandi" and no "Fyrri bið". The page made exactly one request to `/rest/v1/hg_events` with `item_id=eq.<id>` (`order=created_at.asc,id.asc&offset=0&limit=1000`).
2. "Bíður utanaðkomandi", `Karen hjá Brynju`, `Tilboð sent`, "Eftir viku": the tab read "Bíður: Karen hjá Brynju, gá aftur 15. des., Tilboð sent" with "Taka upp núna" and no "Fyrri bið". After "Taka upp núna", with the panel still open, "Fyrri bið" appeared under the two buttons with one line, "Karen hjá Brynju, 8. des.", and "Tilboð sent" after it in the muted colour (`rgb(106, 117, 133)` beside `rgb(169, 180, 195)` for the line). Still one request with `item_id=eq.`. The script's first run saved the wait and then failed on its own text locator; the second run opened the card while it waited (one request) and went on from there.
3. "Fresta spjaldi" with "Fyrri bið" showing: the menu's top was 8 px under the bottom of the two buttons, it overlapped the list, and the point inside the list was covered by the menu (it lies over the list). Esc closed the menu and left the panel open.
4. `Jón hjá RV` with "Á morgun" and `Anna í prentsmiðjunni` with "Eftir viku", both with no reason and each taken up at once: three lines, "Anna í prentsmiðjunni, 8. des.", "Jón hjá RV, 8. des.", "Karen hjá Brynju, 8. des." with "Tilboð sent", and no "Sýna allar". Still one request with `item_id=eq.` for the whole page.
5. The CLI snoozed the card on "Karen hjá Brynju" until 2026-12-15, then until 2026-12-22 with `--reason "Ítrekað"`. Staða read "Bíður: Karen hjá Brynju, gá aftur 22. des., Ítrekað", and "Fyrri bið" held the same three lines.
6. `update hg_items set snoozed_until = current_date` on the card: Staða read "Komið aftur. Beðið var eftir Karen hjá Brynju." above the two menus, and "Fyrri bið" held three lines.
7. "Fresta spjaldi", "Á morgun": the event row shows the snooze (`until` 2026-12-09, no name), but the script's wait matched "Frestað til" elsewhere on the page before the panel changed, so "Frestað til 9. des." and the list during that snooze were not read. After "Taka upp núna" the list held four waits: three lines, "Karen hjá Brynju, 8. des." with "Ítrekað" on top, then Anna and Jón, and "Sýna allar (4)". The step was not run again, because a second snooze would have changed the eleven events step 8 moves.
8. The select gave eleven rows in the order snoozed, woken, snoozed, woken, snoozed, woken, snoozed, snoozed, snoozed, snoozed, woken, as expected. The update moved the first nine back by 30, 27, 24, 21, 18, 15, 12, 9 and 6 days (2026-11-08 to 2026-12-02); the last two stayed on T.
9. "Fyrri bið", newest first: "Karen hjá Brynju, 26. nóv. til 8. des." with "Ítrekað", "Anna í prentsmiðjunni, 20. nóv. til 23. nóv.", "Jón hjá RV, 14. nóv. til 17. nóv.", and behind "Sýna allar (4)": "Karen hjá Brynju, 8. nóv. til 11. nóv." with "Tilboð sent". The Saga tab started with "Claude setti spjaldið í bið eftir Karen hjá Brynju til 15. des." stamped thirty days ago, with "stofnaði verkið" after the moved events. It had 12 rows, and the SQL count of the card's events (not `comment.added`) plus its comments was 12. The SQL step also logged "Kerfið setti spjaldið í bið eftir Karen hjá Brynju til 8. des.", a test artefact. Events of the project newer than the card's oldest event: **5196**, so the oldest events of the card are far outside the board's newest 500 and show only through the card's own read.
10. At 390 by 844: the four lines sit inside the sheet (each 340 px wide inside a sheet from 1 to 389, no line wider than its box, page scroll width 390); these names and reasons fit on one line. "Sýna allar (4)" opened the fourth. "Fresta spjaldi" opened 8 px under the two buttons, from their left edge, over the list.
11. With `hg_events` reads by `item_id` aborted, the panel closed and the card opened again: Staða showed no error line and no "Fyrri bið" (the board's events of this card hold no outside wait). Saga showed the board's three rows, and after about 6 seconds "Ekki tókst að sækja alla sögu spjaldsins. Hér sést aðeins það nýjasta." with "Reyna aftur" above them. The delay is supabase-js: the page sent the read four times (one try and three retries) before it failed. After the route was lifted, "Reyna aftur" took the line away and the 12 rows of step 9 were back.

Screenshots in `.playwright-mcp/shots/` (not committed): `j4-step3-menu.png`, `j4-step9-stada.png` (Staða with the fold open), `j4-step9-saga.png`, `j4-step10-phone.png`, `j4-step10-phone-menu.png`, `j4-step11-failed.png`.

In the headless browser the Saga stamps of the moved events read "M11 8, 09:46" in place of a month name. That is `formatStamp` in `src/shared/lib/dateUtils.ts`, older than this plan, and most likely the reduced locale data of headless Chromium; "Fyrri bið" prints "26. nóv." in the same page. Worth a look in a real browser when Heimir opens an old card.

The card was then dropped (`item set --status dropped --force`).

## What Heimir checks

1. On a real card that waited on someone outside and was taken up, or came back and moved on: the Staða tab shows "Fyrri bið" under the two buttons, with who, from which day to which day, and the reason.
2. The Saga tab of an old card reaches back to "stofnaði verkið", and its days read as days ("8. nóvember"), not "M11 8".
3. On the phone: the lines of "Fyrri bið" wrap inside the sheet, and the two menus still open under their buttons.
4. The decisions he has not seen: the list is a block of its own right under the buttons; a wait set and taken up on the same day is listed, with one day; the year follows the last day when a wait ended in an earlier year; the wait the card still carries is not in the list until the card lets go of the name; after a failed read only the Saga tab says so.

## Open

1. A change of only the name on the same snooze day logs no event (0020), so that wait is not in the history. One case of it: a CLI `item snooze` on a card that is already snoozed, with the same day and a new name, changes the name with no event, so for a while the old name is listed as ended today.
2. When the card row arrives before its own new `item.snoozed` event, with the same name as an un-ended old wait, that old wait hides for that moment and comes back with the event.
3. A panel left open while more than 500 newer events land in the project can lose an event of its card from Saga until the card is opened again.
4. After a failed read the Saga tab shows the board's rows with no note for about 6 seconds, while supabase-js retries the read three times.
5. The walk could not watch the CLI and SQL writes arrive in an open panel (see Rulings) and did not read the "Frestað til 9. des." state of step 7.
6. Live residue: the walk left events moved back in time on the dropped scratch card `0b7116e9`. Never unread for anyone else; harmless if left.
7. At the merge: add this plan's cache entries to the main checkout's `src/shared/i18n/locales/.is.cache.json` with the script in the plan's "Merge" section, not a copy over it, so another J plan's entries stay.
