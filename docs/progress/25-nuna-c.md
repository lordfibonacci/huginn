# 25. Núna C: the list "Hjá þér núna"

Plan: `docs/superpowers/plans/2026-12-07-nuna-c-hja-ther-nuna.md`. Huginn card `03a9bf9a`, plan row `9a7ec7d0`. No migration.

## What was wrong

After Núna A and B a viewer could answer, snooze and read an action on a card, but nothing showed what waits on them across all cards. They had to open cards one by one, and the number `pull --brief` prints at the start of a session had no counterpart on the web.

## What was built

- `lib/mine.ts`: `MINE_DONE_DAYS` (7), `mineSnoozed` and `mineDone`, next to the existing `mineNow`.
- `MinePanel`, the fourth panel content: the viewer's active actions, open questions and cards that wait on them with nothing of theirs on them, then two folded groups, "Frestað" and "Afgreitt síðustu 7 daga". A check line keeps the check box of a card's action row at the front (`ActionCheck` and `useActionDone`, now exported from `ActionList.tsx`), so one click marks it done; a click elsewhere on the row opens the reader. A row opens the same `ActionReader` as on a card with the list as its sequence, `QuestionReader` (new, in `components/panel/`) for a question, or the card for a card line. `ActionReader` now exports `Text`. The list stays mounted (`hidden`) under a reader, so its scroll and an open fold survive Til baka. `QuestionReader` shows a "Ráðlegging:" paragraph under its own label, as `ActionReader` does.
- The top bar button `.hg-mine-btn` with `.hg-mine-badge` shows `mineNow(...).length`, the number `pull --brief` prints for the viewer. `BoardPage` owns `mineOpen` and `mineReading`; picking a card, a module or a box closes the list.
- Below 480 px the button is a `--hg-touch` square with the badge on its corner (the filter badge tokens), and the narrow top bar gives up room in one step: below 480 px the live dot and the project caret no longer show (before: below 360 and 380 px). `--hg-proj-select-pad-phone` was removed.
- Tokens: the `/* ---------- Mine list ---------- */` block (`--hg-mine-*`, `--hg-radius-mine-badge`). Classes: `.hg-mine`, `.hg-mine-head|eyebrow|count|lead|body|empty`, `.hg-mine-btn`, `.hg-mine-badge`. The card link in the reader's meta row (`.hg-ar-meta button`), first used by this list, has a 44 px target through `--hg-ar-meta-link-line` and a negative margin, so the meta row keeps its height.
- `scripts/hg-shots.mjs` takes `14-mine` (button clicked, list shot, closed) in the phone, tablet and tabletLand runs, read only; only the phone run was executed, against a local preview.

856 vitest tests, `npm run build` green.

## Reviews

- Task 1 (helpers), Sonnet: clean.
- Task 2 (the panel, the readers and the button), Opus: one Important, the project name in the top bar cut at 390 px. Fixed in fb41c16, Sonnet re-review clean.
- Task 3 (screenshots and docs), Sonnet: clean.
- Final review of the branch, Fable: four Important (a check line had no check box, against spec 8; going back from a reader lost the list's scroll and open folds; the card link in the reader meta row was about 18 px tall; CLAUDE.md and this file were wrong about the narrow top bar) and five Minor (a "Ráðlegging:" paragraph dropped by `QuestionReader`, two lines in this file, the reviews section, a sentence on `mineReading` in CLAUDE.md, the unused key `vinnubord.mine.nextLine`). All fixed in one wave, read by a re-review. Standing as planned: done rows show the answer before the card title, and the open state of the list is not remembered.

## What Heimir checks

1. On huginn.pro the new button in the top bar shows a number and opens the list; on his phone the same, with the button a comfortable tap target, and the project name in the top bar reads whole.
2. Open it on the computer and on the phone, answer one action in the reader and move on to the next one in the list. A check line is marked done with its check box, without opening it.
3. The number on the button matches the session start line of the next metta session.

## Open

1. Below about 385 px wide the project name in the top bar is cut: on 375 px iPhones (SE, mini) and on 360 px Android phones, where only its first letter shows; at 390 px it shows whole. Freeing it would mean moving one 44 px control off the narrow bar, a design call for Heimir.
2. The spec (section 8) says the browser remembers whether the list was open; the plan built it without that, so the list is closed after a reload.
3. Done rows of a card someone dropped stay in "Afgreitt síðustu 7 daga", because it is the viewer's own history.
