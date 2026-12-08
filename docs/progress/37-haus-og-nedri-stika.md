# 37. Haus og neðri stika: the top bar in two rows and a bottom bar on phones

Plan: `docs/superpowers/plans/2026-12-08-haus-og-nedri-stika.md`. Spec: `docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md`. Huginn card `4184105d`. No migration.

## What was built

The top bar had grown plan by plan and no longer fit one line: the counters got what was left and vanished, and a phone had six buttons and a clipped project name on top. Now the desktop bar has two rows, the project is chosen in the viewer menu, and a phone has one row at the top and a bar of five buttons at the bottom.

- Task 1 (89a88c7): the top bar is a grid at every width. From 1024 px row one holds the raven, "Huginn", the project name as text (`.hg-proj`, ends in an ellipsis), search, Pakki, Tögg, Sýn and the buttons, and row two every counter, with "Hreinsa" last. The project select left the bar for a "Verkefni" row in the viewer menu (`.hg-proj-row`), shown only to a viewer in more than one project. `scripts/hg-top.mjs` (`npm run top:hg [wide|phone|all]`) checks the layout at eleven widths, read only.
- Task 2 (e4388e9, review fix 5eabc4b): `BottomBar` (`.hg-bot`), a flex child of `BoardPage` under the board below 768 px, with Listi, Hjá þér (with its number), the new item button, Leita and Síur (with the pick count). The bar carries the bottom safe area, so the zoom control, the toast, the selection bar and the list no longer add it. The fix put the board's own notice and the control stack right on phones (Rulings 1 and 2).
- Task 3 (83137c7): below 768 px `TopBar` renders the counters and the viewer menu only; the raven, the project name and the other buttons are gone from it, and the search field opens as a second row. The `(max-width: 479px)` block of the top bar is removed. The tablet bar (768 to 1023 px) changed only by losing the project select.
- Task 4: the pictures, this doc, `CLAUDE.md` and the spec status.

## Rulings

1. The notice of a failed move (`moveError`) lies inside `.hg-board-wrap`, not in the page as the plan assumed, so the phone override of `.hg-board-wrap` also sets `--hg-bot-h: 0px`; the two page notices keep the root value and clear the bar.
2. A root token `--hg-control-stack-base` carries the control stack without the safe area. The root `--hg-control-stack` adds `--hg-safe-bottom` to it, and the phone override uses the base alone, so the formula is not copied.
3. The Síur button of the bottom bar has `aria-label` "Síur", like the top bar's filter button, so its badge number is not read as part of its name.
4. The bottom bar follows the mockup and spec 4.3 in height and in the + button: `--hg-bot-h` 68 px, the + 52 x 48 with radius 16. The icon size, the gap and the badge offsets stay as the plan set them.
5. `npm run translate` gave "Með þér" for `bottom.mine`; it is set to "Hjá þér" in `is.json` and in the worktree's gitignored `.is.cache.json`, and the merge copies that cache entry to the main checkout.
6. Below 1366 px the view name in the Sýn button is capped at `--hg-view-name-w-mid` (110 px), so a long view name with picks on Pakki and Tögg cannot push "Nýtt verk" off screen or the raven under the search field; `top:hg` checks it.
7. Closing the list returns focus to the list button of either bar (`.hg-list-btn` or `.hg-bot-list`).
8. `shots:hg tablet` stopped at `9-list-pick` on main as well (the side panel of step 5 stayed open); the script now closes it before the list pick.

## Walk

On the worktree's own preview (`npm run build`, `npm run preview -- --port 4181 --strictPort`, because 4173 was taken), signed in as the smoke user. `SITE=http://localhost:4181 npm run top:hg` ended with:

```
ok 100/100
```

The pictures read (`.playwright-mcp/shots/`, not in git), checked against the spec's section 3 and the mockup (`project/Main.dc.html` and `project/SimiNedriStika.dc.html` of the artifact):

- `top-1920.png`: two rows. Row one: raven, "Huginn", "Metta", search, Pakki, Tögg, Sýn, and at the right Hjá þér (10), Kassi, Listi, Lifandi, H and Á, the avatar and "Nýtt verk". Row two: all five counters whole.
- `top-1366.png`: the same two rows, every counter whole; the order of row one is the mockup's.
- `top-1024.png`: "Huginn", "Lifandi", the participants and the text of "Nýtt verk" are hidden as the spec says (under 1280 and 1100), the live dot stays, the five counters are whole on row two.
- `tablet-1-load.png` (810 px): the tablet bar as before, raven and "Metta" as text, the icon buttons, no select, the counters on row two.
- `top-390.png`: one row at the top, the counters fading at the right edge and the avatar; the bottom bar with Listi, Hjá þér (10), the light +, Leita and Síur at the bottom edge; the zoom control above the bar.
- `phone-4-filters.png`: the filter sheet rises over the bottom bar and covers it. `phone-14-mine.png` (after the change below): the Hjá þér sheet ends above the bottom bar.

The tablet run of `npm run shots:hg` stopped after `tablet-8-list`: on the tablet the side panel opened at `5-panel` was still open after Esc, and it covered the first list row the script taps for `9-list-pick`. Main does the same (Ruling 8): one Esc only leaves a focused field in the panel. The script now presses Esc until the panel is closed, at most three times.

After the final review's fix wave, on the same preview, `top:hg` (its long name check now also sets a 50 character view name and picks on Pakki and Tögg) ended with:

```
ok 100/100
```

`SITE=http://localhost:4181 npm run shots:hg phone` and `npm run shots:hg tablet` both ran to the end (`14-mine`) with no thrown error. Their last lines:

```
phone {"zoom":"0.800","cards":115,"countsWidth":316}
phone no open action on the first list rows, action shots skipped
tablet {"zoom":"0.800","cards":115,"countsWidth":786}
tablet no open action on the first list rows, action shots skipped
```

## After the merge

Heimir tried the bar on his phone on 8 December 2026: the Hjá þér sheet covered the bottom bar. He chose that it end above the bar, so the bar always shows and the same button closes it again (plan `docs/superpowers/plans/2026-12-08-spjald-ofan-vid-stiku.md`, commit f2cb000). Every `PanelShell` sheet does so, a card included, so the sheet does not jump when a row of Hjá þér opens its card. The filter and new item sheets still cover the bar. On a phone the Listi and Leita buttons close an open sheet first, so they never act behind it. `npm run top:hg` checks that the Hjá þér sheet ends above the bar and that the bar closes it.

The Android back button, which closes the app instead of what is open, is its own card (`627c6f1d`), for a Fable plan.

## For Heimir to try

1. The search button of the bottom bar opens the keyboard on his iPhone, also with a card or Hjá þér open (the tap closes the sheet first).
2. The bottom bar clears the home indicator.
3. The project choice in the menu, on the phone and on the desktop.
4. On an Android phone, write a comment in a card: the bottom bar sits between the field and the keyboard (on an iPhone the keyboard covers it). A tap on Listi, Hjá þér or Leita there closes the card and the unsent text is lost. Keep the bar there, or hide it while a field in the sheet has focus?

## Open items

- The search field is 120 px from 1024 to 1499 px (`--hg-search-w-mid`); the mockup draws 170 px at 1366. Parked: row one has no slack once a view is chosen. If Heimir wants it, move the `max-width: 1500px` rule to `1365px` together with the view name cap.
