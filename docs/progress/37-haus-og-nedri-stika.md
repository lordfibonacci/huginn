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
4. `--hg-bot-new-h` is `var(--hg-touch)`.
5. `npm run translate` gave "Með þér" for `bottom.mine`; it is set to "Hjá þér" in `is.json` and in the worktree's gitignored `.is.cache.json`, and the merge copies that cache entry to the main checkout.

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
- `phone-4-filters.png` and `phone-14-mine.png` (Task 3): the filter sheet and the Hjá þér sheet rise over the bottom bar and cover it.

The tablet run of `npm run shots:hg` stopped after `tablet-8-list`: on the tablet the side panel opened at `5-panel` was still open after Esc, and it covered the first list row the script taps for `9-list-pick`. Not known whether main does the same; it goes to the final review's triage.

## For Heimir to try

1. The search button of the bottom bar opens the keyboard on his iPhone.
2. The bottom bar clears the home indicator.
3. The project choice in the menu, on the phone and on the desktop.

## Open items

None.
