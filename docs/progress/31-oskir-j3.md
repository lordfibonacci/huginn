# 31. Óskir J3: stamps, a filter, a sort and a fold in "Hjá þér núna"

Plan: `docs/superpowers/plans/2026-12-08-oskir-j3-hja-ther-nuna.md`. Spec: `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`. Huginn card `03a9bf9a`. No migration. Plan J3 of six from Heimir's wishes after testing.

## What was built

The list of what waits on the viewer now says when each line came, can be narrowed and turned around, and remembers how it was left.

- Month names (Task 1, `src/shared/lib/dateUtils.ts`): Chrome has no Icelandic `Intl` data, so the stamps read "November 27" in Heimir's Chrome. In Icelandic `formatDate` now writes the day and the month itself from its own list `IS_MONTHS` ("27. nóvember", "27. nóvember 2025" in another year) and never asks `Intl` for a month. English still goes through `Intl`, and so does the clock.
- Card lines get a stamp (Task 2, `src/vinnubord/lib/mine.ts` and `cli/lib/mine.mjs`): a card line of `mineNow` carries the card's `updated_at` as its `at`, on both sides, so the web reads "síðast hreyft 3. desember" and `pull --for` orders card lines by the same clock.
- The rules of the list (Task 3, `src/vinnubord/lib/mineView.ts`, web only, no CLI copy): `mineShown` filters (Handtök are action, ask and question lines, Spjöld are card lines) and sorts (Elst fyrst, Nýjast fyrst; an action Claude has answered stays first in both), `mineCounts` gives the three counts, the stored choices are read and written per browser in `hg.mine.<projectId>` (`filter`, `sort`, `open`), and `waitedOn` reads a card that is back from a wait on an outsider.
- The panel (Task 4, `src/vinnubord/components/MinePanel.tsx`, `src/vinnubord/hooks/useMinePrefs.ts`, `vinnubord.css`): every line of the open list starts its grey line with its stamp ("sett 27. nóvember · <spjald>", "síðast hreyft í dag 09:43 · ..."), and a card back from an outside wait reads "Beðið var eftir <nafn> til <dagur>." The open list is now the first folded group, "Bíður þín (n)", under a row with the filter (Allt, Handtök, Spjöld, each with its count, a `.hg-reader-mode` group) and the sort (a `.hg-list-sort` select). The row wraps on a narrow panel, and every control in it is `--hg-touch` tall. The reader's sequence ("Handtak i af h", "Næsta handtak") is the shown list. The number on the top bar button and "n handtök" in the head stay `mineNow(...).length` whatever the filter.

992 vitest tests (51 files), `npm run build` green.

## The reviews

Each of Tasks 1 to 4 was reviewed on Opus after it was built and approved with no Critical or Important finding. The Minor notes:

1. The `Intl` restore in the `dateUtils` test has no try/finally.
2. `activeLocale()` is read twice on the English path of `formatDate`.
3. `waitedOn` is tested for mars only, though maí, júní and júlí take the same path.
4. `useMinePrefs` keeps a choice in state with an empty project id, where `useCollapsedPacks` returns early.
5. `useMinePrefs` has no test of its own.

Final review: pending.

## The rulings

1. The stamp helper in `MinePanel` is named `lineStamp`, not `stamp` as in the plan text, because `askedRow` already has a local `stamp`. Cost if wrong: none, a name.
2. With the open group folded, the readers still walk the shown (filtered and sorted) lines, since spec 5.5 names only the filter and the sort for "Næsta handtak". Cost if wrong: a reader opened from elsewhere walks lines the folded list hides. The walk did not pass this case: with the group folded none of its rows can be clicked.

## Walk (Task 5)

On the worktree's preview (port 4174, 4173 was held by another worktree), signed in as the smoke user, who is the service user C, on `/p/metta` with `huginn.lang` set to `is`, at 1440 by 900 and 390 by 844. Scratch cards made with the CLI: `7426eb44` "Prófanir: listi eitt" (with the actions `4d84de7e` "Prófun: já eða nei" and `02fa8191` "Prófun: svar"), `91ab267b` "Prófanir: listi tvö", `fb39fab1` "Prófanir: listi þrjú" (snoozed with `--waits-for "Karen hjá Brynju"` to 2026-12-09, then `snoozed_until = '2026-12-07'` by SQL). Nine of ten items passed, item 9 was not reached, no defect was found.

Other sessions made their own scratch cards on the same user during the walk ("Prófanir: saga fyrri biðar", "Prófanir: lesarinn J1"), so the counts moved between steps (16, 15, then 16 again). Every check below compares numbers read in the same moment.

1. PASS, 1440. The row read "Allt (16)", "Handtök (9)", "Spjöld (7)" (16 = 9 + 7) with the select "Elst fyrst". The top bar button read 16 and the head "16 handtök". The group read "Bíður þín (16)" and was open.
2. PASS, 1440. "Prófun: já eða nei" and "Prófun: svar" read "sett í dag 09:43 · Prófanir: listi eitt". "Prófanir: listi tvö bíður þín" read "síðast hreyft í dag 09:43 · Ekkert er skrifað á þig á þessu spjaldi. Opnaðu það til að sjá hvað það þarf." "Prófanir: listi þrjú bíður þín" read "síðast hreyft í dag 09:43 · Beðið var eftir Karen hjá Brynju til 7. des." with one period.
3. PASS, 1440. List lines read "sett 26. nóvember", "sett 28. nóvember", "síðast hreyft 3. desember", "sett 4. desember". The head of the card "Kennsla: Áhættumat" read "Síðast hreyft: Claude, 3. desember, 16:26." A search of the whole page text for English month names, full and short, found none, with the list open and with the card open.
4. PASS, 1440. "Handtök": nine lines, none with the chip "Spjald", "Bíður þín (9)". "Spjöld": seven lines, all "Spjald", "Bíður þín (7)". Under all three filters the top bar button read 16 and the head "16 handtök", "Frestað (1)" held the same row and "Afgreitt síðustu 7 daga (13)" the same thirteen rows.
5. PASS, 1440, with "Allt". "Nýjast fyrst": the scratch lines stood first (after the other session's card made in the same minute). "Elst fyrst": they stood last, the order reversed. No line with "Claude svaraði" was on the list.
6. PASS, 1440. "Handtök", "Nýjast fyrst", "Bíður þín" folded: the rows hid and the row with the filter stayed. After a reload and opening the list all three were as left, and `hg.mine.74e926d8-f53a-42fc-8a83-c93ec405a6ae` held `{"filter":"actions","sort":"newest","open":false}`. The group was unfolded again.
7. PASS, 1440. With "Handtök" and "Nýjast fyrst" the shown order began "Prófun: svar", "Prófun: já eða nei". Opening "Prófun: já eða nei" read "Handtak 2 af 9". After "Já", "Næsta handtak" opened "Prófun: svar", reading "Handtak 1 af 8": the first line of the shown list, not the oldest line of the whole list.
8. PASS, 1440. "Til baka í listann", "Spjöld", "Afgreitt síðustu 7 daga (14)" unfolded, its first row "Prófun: já eða nei · Já · Prófanir: listi eitt" opened: the buttons were "Til baka í listann" in the bar and under the answer, no "Næsta handtak" and no "Handtak i af h".
9. NOT REACHED. The smoke user had other card lines besides the two scratch ones ("Kennsla: Áhættumat", "Verklag: samhengi í lotustarti", "Kiosk: villur við útskráningu", "Gátlistar: eyðing svæðis" and the other sessions' scratch cards), so "Spjöld (0)" with "Ekkert fellur undir þessa síu." could not be made. The unit tests of Task 4 cover the empty filter.
10. PASS, 390 by 844. The list is the bottom sheet (`hg-panel hg-panel-sheet`, 390 wide from y 48). The row wrapped to two rows inside it (339 wide, 98 tall): the filter group (275 wide) on the first, the select on the second. Each filter button is 44 tall (77, 105, 91 wide), the select 107 by 44. No control's text overflows (scrollWidth equals clientWidth for each), and the point at the centre of each control hits that control, so nothing lies over another.

The two checks handed over from the review of Task 4:

- (a) The filter fits. At 1440 the side panel is 458 wide and the row stands in one line (409 wide, nothing overflows): the three buttons end at x 1261 and the select starts at 1315. At 390 it wraps as in item 10, nothing cut.
- (b) The select is as tall as the filter buttons: 44 and 44 at both widths, tops level at 1440 (y 228). The filter group's box is 46 with its 1 px border.

Screenshots (not committed, the Playwright workspace is `D:/Claude Code/Huginn`): `.playwright-mcp/shots/oskir-j3-list-1440.png`, `oskir-j3-folded-1440.png`, `oskir-j3-list-390.png`.

The three scratch cards were dropped (`item set <id> --status dropped --force`); `pull --for C` lists none of them. The answered "Prófun: já eða nei" and its history stay on the dropped card `7426eb44`, harmless. The scratch cards "Prófanir: saga fyrri biðar" and "Prófanir: lesarinn J1" belong to other sessions and were left to them.

## What Heimir checks

1. On huginn.pro in his own Chrome every stamp reads an Icelandic month, in the list and in the head of a card.
2. The filter, the sort and the folded group are as he left them after a reload, on the computer and on the phone.
3. An action Claude has answered stays first under "Nýjast fyrst".
4. A card that came back from "Bíður utanaðkomandi" says who it waited on and until when.

## Open

1. Rows under "Afgreitt síðustu 7 daga" carry no stamp.
2. The folds of "Spurt", "Frestað" and "Afgreitt" are not remembered.
3. The row with the filter scrolls away with the list.
4. A line the service user gets from a question in an action still reads "sett", not "spurt".
5. Whether the list itself was open is still not remembered (open item 2 of `25-nuna-c.md`).
6. Item 9 of the walk (the empty filter "Spjöld (0)") was not reached on the preview.
