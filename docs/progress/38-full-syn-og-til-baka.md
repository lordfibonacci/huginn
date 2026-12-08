# 38. Full sýn og til baka: panels as pages on phones, and back closes what is open

Plan: `docs/superpowers/plans/2026-12-08-full-syn-og-til-baka.md`. Spec: `docs/superpowers/specs/2026-12-08-full-syn-og-til-baka-design.md`. Huginn cards `50bc49be` and `627c6f1d`. No migration.

## What was built

On a phone the panel was a bottom sheet with a handle, a drag and a half stop, and the Android back button closed the app instead of what was open. Now below 768 px the panel is a page from the top edge of the screen down to the bottom bar, nothing is dragged, and what is open lies in layers that back closes one at a time.

- Task 1 (b49154c): the pure rules, tested: `lib/back.ts` (`RANK`, `topLayers`, `settle`, `closesOnPop`) and `lib/keyboard.ts` (`keyboardUp`).
- Task 2 (b4e2e8e): the store of open layers and their history entries (`hooks/backLayers.ts`: `openLayer`, `useBackLayer`, `useBackDepth`, `goBack`) and `useKeyboardOpen`.
- Task 3 (d88e0bb): the panel is a page: `PanelShell` renders `.hg-panel-page` below 768 px, with no handle, no drag and no half stop, and takes `onBack` in place of `onClose` and `onEscape`.
- Task 4 (c65b02b): what the sheet left behind is removed: `lib/sheet.ts` and its test are deleted, and `freeRect` no longer reserves a half sheet.
- Task 5 (147342d, review fix 3786a30): the layers in `BoardPage`: the panel, the readers and the list register layers, and an item opened from Hjá þér, its reader or a module lies over it (`.hg-layer`).
- Task 6 (21772fe): every dropdown (`useDismiss`) and the new item sheet register layers, so back closes them.
- Task 7 (c705f7e, review fix 1f11be9): the back button in the middle of the phone bottom bar (`.hg-bot-back`, in the plus's place while anything is open), and the bottom bar hides while the keyboard is up (`.hg-kb`).
- Task 8: this doc, `CLAUDE.md`, `src/vinnubord/README.md` and the spec status.

The layers and the history rule are in `lib/back.ts` and `hooks/backLayers.ts`, the on screen keyboard in `lib/keyboard.ts` and `hooks/useKeyboardOpen.ts`. `CLAUDE.md` has the details under Key Patterns ("Back closes the top layer").

## Rulings

1. A mine reader hidden under an item keeps its draft: the top bar's list button closes only the top reader, and Ctrl+F counts the mine reader only when no item lies over it (3786a30). Found in the Task 5 review.
2. A tap on the back arrow of the bottom bar while a dropdown was open closed the menu on the pointer down, so the arrow became the plus under the finger and the new item sheet opened. `useDismiss` now leaves a pointer down on `.hg-bot-back` to that button, whose click closes the menu as one step (1f11be9). `top:hg` checks it with a tap at the three phone widths, three checks more than the plan counted.
3. On a phone the Listi button of the bottom bar is lit while a card page lies over the list, because the list is open under it. Kept as is.
4. The comment above `BottomBar` says the panel page, not the panel sheet.
5. On an iPhone the bottom bar does not hide with the keyboard. The layout viewport there keeps its height, so the bar is already under the keyboard, and hiding it would drop the page under the keyboard. `useKeyboardOpen` reports the keyboard only when the layout viewport follows it.
6. Signing out closes the viewer menu first, so the menu's entry is not left behind the login page.
7. The store counts a click as a touch. A user back or forward that closes nothing also waits for a touch before an entry is added, and a traversal of the store's own that brings no popstate within a second is given up without a new one.

## Walk

On the worktree's own preview, `npm run top:hg` ended with:

```
ok 166/166
```

The plan counted 163, plus the three checks of Ruling 2. The baseline before Task 1 was `ok 112/112`. 1127 vitest tests pass (1112 before: 16 more for back and the keyboard, 7 more for the store, 8 fewer for the deleted sheet tests and the `freeRect` half sheet test).

The pictures read:

- `phone-5-panel`, `phone-11-reader` and `phone-14-mine`: the panel is an opaque page from the top edge, with no top bar, no handle and no X. The five buttons of the bottom bar are whole under it, and the back arrow sits in a dark box in the middle.
- `phone-1-load`: the light plus in the middle of the bar.
- `phone-9-list-pick` shows the card page, and `phone-9b-back-to-list` the list again after back with the picked row lit. `shots:hg phone` printed `ok   back from a card lands on the list`.

## For Heimir to try

Scripts press back with `history.back()`, which does not meet Chrome's rule about entries added without a touch. Only a real phone does.

1. Android, the installed app: open Hjá þér, open a line, press "Opna spjaldið", open an action on the card. Back four times closes the action, the card, the line and Hjá þér, one each. The fifth back leaves the app.
2. Android: open the list, pick a card, back. You are on the list again, where you had scrolled to.
3. Android: write in the chat of a card. The bottom bar is gone while the keyboard is up, and comes back with the first back.
4. iPhone: the same walk as in 1 with the button in the middle of the bottom bar. A swipe from the left edge does the same.
5. A computer: open a card from Hjá þér. Esc closes the card and Hjá þér shows again. The browser's back button does the same.
6. iPhone: open a card and tap the chat field. The field stays above the keyboard and you can see what you write.
7. Android: open the avatar menu, tap Listi, scroll the list, press back. The list closes and you stay in the app.
