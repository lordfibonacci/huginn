# 30. Bið H1: a card that waits on someone outside

Plan: `docs/superpowers/plans/2026-12-07-bid-h1-utanadkomandi.md`. Spec: `docs/superpowers/specs/2026-12-07-bid-eftir-utanadkomandi-design.md`. Huginn card `03a9bf9a`, plan row `4c90d74f`. Migration 0020. Plan H1 of two (H2 is the `/huginn` skill in metta2_new).

## What was built

A snooze that shows. One new column, `hg_items.waits_for`, turns a card snooze into a wait on someone outside Huginn. The day, the wake triggers, "Komið aftur" and the silence are the snooze machinery of 0018, unchanged.

- Migration `0020_hg_item_waits_for`: `hg_items.waits_for` (text, null; trimmed, not empty, at most 80 characters). `hg_items_snooze` clears the name with the snooze and the reason, `hg_touch_updated_at` keeps it silent, `hg_log_event` puts `waits_for` on `item.snoozed`. `npm run smoke:hg` scenario 18 covers it.
- Rules (`src/vinnubord/lib/snooze.ts`, `status.ts`, `history.ts` and the CLI copies, pinned by `cli/lib/parity.test.mjs`): the name has a meaning only while the card is snoozed by its own day. Such a card is lilac, counts with "Bíða annarra", is on nobody's "Hjá þér núna" and reads "Bíður: <nafn>, gá aftur <dagur>". A plain snooze stays stone with "Frestað til". A card snoozed because all its actions are snoozed never waits on an outsider. On the day the card is an ordinary card again with "Komið aftur". Its Staða tab says "Komið aftur. Beðið var eftir <nafn>." for the two days "Komið aftur" lasts, then "Beðið var eftir <nafn>." until it is snoozed again or moves (a change of status or waiting on, a new action, a new question or a plan move clears the snooze and the name with it). Saga reads "setti spjaldið í bið eftir <nafn> til <dagur>".
- Board: a waiting card is drawn solid and lilac, not dashed and faded like a parked or plainly snoozed card.
- Web: "Bíður utanaðkomandi" beside "Fresta spjaldi" on the Staða tab (`SnoozeMenu` with `who`: the name field comes first and the day buttons stay disabled until it has text). `snoozeItem` and `wakeItem` in `src/vinnubord/lib/api.ts` write `waits_for` every time, null for a plain snooze and on wake.
- CLI: `huginn item snooze <id> --until <dagur> --waits-for "<nafn>"`; `pull` lists such a card under `## Bíður utanaðkomandi` (after the participant groups, before "Tilbúið til byggingar"), and `item.md` names the wait. `cli/lib/ops.mjs` writes `waits_for` on every card snooze and wake.
- Layout (Task 5): the two menus stood stacked, so `vinnubord.css` puts them in one row that wraps on a narrow panel (`--hg-snooze-pair-gap`, `.hg-pn-sec:has(> .hg-snooze)`). After the final review both menus hang from the section and open from its left edge under the row, so neither leaves a 360 px panel, and they share one `details` name, so opening one closes the other.

956 vitest tests, `npm run build` green, `npm run smoke:hg` printed `ok 18/18`.

## The migration

Applied through the MCP `apply_migration` on 2026-12-07 by the controller (the connector did not decline it), after reading the SQL. Additive: one nullable column and a check, three functions redefined. Compatible with the code on main before the merge.

## Rebase

Spjall F1 landed on main (ce04a26) during the build. The branch was rebased cleanly onto it; the first three tasks got new SHAs (1bc43f9, f409cf7, 0b51d87), vitest and the build stayed green.

## Rulings

- T3 may touch `cli/lib/write.mjs` and `write.test.mjs`: Step 4 mandates `normalizeWaitsFor` there. Cost if wrong: none.
- The T1 implementer writes the migration and the smoke but does not apply it; the controller reads the SQL, applies it with MCP `apply_migration` and runs the smoke, because the apply is a live DB side effect the controller should see first. Cost if wrong: one extra round trip.
- The parity board count is 1536, not 960: the plan's 960 assumed a wrong base (the real base is 768, doubling is the intent). Cost if wrong: none, a count assertion only.
- The CLI `toneOf` returns stone for a parked card with a stale `waitsFor` entry: the plan's parity test and the web `itemTone` both demand stone for parked. Cost if wrong: none.
- A parked card with a named snooze label is not guarded in `itemStatusLabel` (`status.ts`): unreachable, since `hg_items_snooze` clears `snoozed_until` when the status is parked and the computed snooze never carries a name. Cost if wrong: a mislabelled parked card, a one line fix later.
- The `readerSnooze` blank name test and the comment wrap in `status.mjs` are left as they are: polish, no behaviour risk. Cost if wrong: none.
- Plan gap found by the controller: `Board.tsx` drew a snoozed card with `parked` (dashed, faded), against the spec ("áfram litað á borðinu") and the walk ("lilac, not faded"). Added to Task 4: `parked` is true only for status parked or a snooze without `waitsFor`. `moduleTone` (`layout.ts`) is left as it is: the spec speaks of the card, a module tint is not required. Cost if wrong: a module bar stays quiet beside a lilac card.
- If the walk showed the two menus stacked instead of side by side (spec: "við hliðina á"), the Task 5 implementer adds a token only CSS rule in `vinnubord.css` in its own commit, reviewed with Task 5. The walk showed them stacked, so the rule was added. Cost if wrong: one CSS rule.

## Walk (Task 5)

On the worktree's preview at 1440 by 900 and 390 by 844, signed in as the service user C, on the scratch card `e933b50d` "Prófanir: bið eftir utanaðkomandi" (created waiting on C). Port 4174, because 4173 was taken by another worktree's preview. All six steps passed.

1. Staða: before the CSS rule the two menus stood stacked; after it "Fresta spjaldi" and "Bíður utanaðkomandi" stand side by side at both widths. In the second, "Á morgun", "Eftir viku", "Eftir mánuð" and the date field were disabled until a name was typed.
2. "Karen hjá Brynju", "Eftir viku": the tab read "Bíður: Karen hjá Brynju, gá aftur 14. des." with "Taka upp núna" (both widths). The card was lilac (`hg-tone-lilac`, no `hg-card-parked`, opacity 1, solid border) and read the same line. Pills: "bíða annarra" 38 to 39, "bíður þín" 10 to 9, "í bið" 38 unchanged. "Hjá þér núna" went from 12 to 11 and no longer listed the card.
3. `pull` listed it under `## Bíður utanaðkomandi`: `- [lilac] Prófanir: bið eftir utanaðkomandi, Bíður: Karen hjá Brynju, gá aftur 2026-12-14, ...`.
4. "Taka upp núna", then "Fresta spjaldi", "Eftir viku": the card turned stone (`hg-card-parked`) and read "Frestað til 14. des.", no name. `select waits_for` gave null.
5. Woken (the card went back to coral "Bíður þín"), the wait set again, then `snoozed_until = current_date` by SQL: the card read "Bíður þín" with "Komið aftur" beside it, and the Staða tab said "Komið aftur. Beðið var eftir Karen hjá Brynju." above the two menus.
6. Saga read "Claude setti spjaldið í bið eftir Karen hjá Brynju til 14. des." The SQL step also logged "Kerfið setti spjaldið í bið eftir Karen hjá Brynju til 7. des.", a test artefact.

The CLI write: `item snooze e933b50d --until 2026-12-15 --waits-for "Karen hjá Brynju"` replied "Verk #e933b50d bíður utanaðkomandi til 2026-12-15: Karen hjá Brynju.", the row held the name and the day, and `pull` listed it under `## Bíður utanaðkomandi`. The card was then dropped (`item set --status dropped --force`) and is gone from `pull`.

In the Task 5 walk both menus could be open at once and then overlapped. The final review fix wave made them exclusive (one `name` on both `details`), checked at 1440, 390 and 360.

## What Heimir checks

1. On a real card that waits on someone outside (Brynja: tilboð first): Staða, "Bíður utanaðkomandi", type the name, pick a day. The card stays lilac on the board, the "bíða annarra" pill counts it, and it leaves "Hjá þér núna".
2. The two menus side by side on the phone and the iPad: opening one closes the other, and each opens fully inside the panel.
3. On the day: the card reads "Komið aftur", and the Staða tab says who it waited on.
4. The four decisions of spec 6 he has not seen specifically: the name is free text, not a list of parties; the wait is silent (no unread for others, it shows in Saga); a wait is only on a card, not on an action; on the day the Staða tab reads "Komið aftur. Beðið var eftir ..." for two days and then "Beðið var eftir ..." until the card is snoozed again or moves (a change of status, a new action, a new question or a plan move).

## Open

1. Done in the final fix wave: the two snooze menus are exclusive (one `details` name), the `itemLine` doc comment, the group order assertion in `format.test.mjs` and the comment rewrap in `SnoozeMenu.tsx`.
2. From Task 1, left as they are: the insert path keeps `waits_for` without `snoozed_until` (as `snooze_reason`, no writer inserts one), and a change of only `waits_for` on the same day logs no event.
3. Left as cosmetic: a long line in `cli/lib/mirror.mjs`, a redundant `oneLine` in `cli/lib/commands.mjs`.
4. At the merge: copy the worktree's `src/shared/i18n/locales/.is.cache.json` (with the six verbatim values, `waitWas` included) to the main checkout, so `npm run translate` there keeps them.
5. Live residue: the walk left history events on the dropped scratch card `e933b50d`. Never unread for anyone else; harmless if left.
