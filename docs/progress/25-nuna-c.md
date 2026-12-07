# 25. Núna C: the list "Hjá þér núna"

Plan: `docs/superpowers/plans/2026-12-07-nuna-c-hja-ther-nuna.md`. Huginn card `03a9bf9a`, plan row `9a7ec7d0`. No migration.

## What was wrong

After Núna A and B a viewer could answer, snooze and read an action on a card, but nothing showed what waits on them across all cards. They had to open cards one by one, and the number `pull --brief` prints at the start of a session had no counterpart on the web.

## What was built

- `lib/mine.ts`: `MINE_DONE_DAYS` (7), `mineSnoozed` and `mineDone`, next to the existing `mineNow`.
- `MinePanel`, the fourth panel content: the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them, then two folded groups, "Frestað" and "Afgreitt síðustu 7 daga". A row opens the same `ActionReader` as on a card with the list as its sequence, `QuestionReader` (new, in `components/panel/`) for a question, or the card for a card line. `ActionReader` now exports `Text`.
- The top bar button `.hg-mine-btn` with `.hg-mine-badge` shows `mineNow(...).length`, the number `pull --brief` prints for the viewer. `BoardPage` owns `mineOpen` and `mineReading`; picking a card, a module or a box closes the list.
- Below 480 px the button is a `--hg-touch` square with the badge on its corner (the filter badge tokens), and the narrow top bar gives up room in one step. `--hg-proj-select-pad-phone` was removed.
- Tokens: the `/* ---------- Mine list ---------- */` block (`--hg-mine-*`, `--hg-radius-mine-badge`). Classes: `.hg-mine`, `.hg-mine-head|eyebrow|count|lead|body|empty`, `.hg-mine-btn`, `.hg-mine-badge`.
- `scripts/hg-shots.mjs` takes `14-mine` (button clicked, list shot, closed) in the phone, tablet and tabletLand runs, read only; only the phone run was executed, against a local preview.

856 vitest tests, `npm run build` green.

## Reviews

Task 1 (helpers), Task 2 (the panel, the readers and the button) and the narrow top bar fix were reviewed in their own rounds. Task 3 (screenshots and docs) is read by the final review.

## What Heimir checks

1. On huginn.pro the new button in the top bar shows a number and opens the list; on his phone the same, with the button a comfortable tap target.
2. Open it on the computer and on the phone, answer one action in the reader and move on to the next one in the list.
3. The number on the button matches the session start line of the next metta session.

## Open

1. At 360 px wide (small Android phones) the project name in the top bar is cut to its first letter; at 390 px it shows whole. Freeing it would mean moving one 44 px control off the narrow bar, a design call for Heimir.
2. The spec (section 8) says the browser remembers whether the list was open; the plan built it without that, so the list is closed after a reload.
3. Done rows of a card someone dropped stay in "Afgreitt síðustu 7 daga", because it is the viewer's own history.
