# Saga nýjast efst: the newest entries first, the rest behind "Sjá fleiri"

Status: approved by Heimir 2026-12-09. Small task (see the plan's size table).

## Intent

The Saga tab of a card lists every event and comment of the card, oldest first. A card that has been worked on for weeks has dozens of lines, the reader has to scroll to the bottom to see what happened last, and the long list makes the panel heavy. Heimir wants the newest on top and only the newest few shown, with a button for the older ones.

## Goals

- The Saga tab reads newest first.
- At first it shows the newest 15 entries.
- A button under the list, "Sjá fleiri (n eldri)", adds 15 older entries per press and says how many are left. It is gone when everything shows.
- Opening another card starts over at 15.

## Non goals

- No change to what is read from the database. The panel still reads every event of its card once when it opens (`useItemEvents`).
- No change to what the timeline contains: events and comments together, `comment.added` left out.
- No change to the mirror files (`saga.md`) the CLI writes.

## Anti goals

- An entry must never show twice or go missing because of the cut.
- The order of `mergeItemEvents` (oldest first) stays as it is: "Fyrri bið" reads it.

## Approaches

1. Cut the drawing only (picked). `itemHistory` returns the timeline newest first, a pure `historyWindow` cuts it, and `HistoryTab` holds how many show. No database or hook change, the realtime merge is untouched.
2. Page the database read: read the newest page of `hg_events` on open and the next page on a press. It saves little (one light query per opened card today) and it complicates the merge with the board's realtime events and "Fyrri bið", which needs every event of the card. Rejected.
3. Fold the older entries in a `<details>` like "Sýna allar (n)" in "Fyrri bið". All or nothing: a card with 200 entries would draw them all on one press. Rejected.

## Design

- `lib/history.ts`: `itemHistory` sorts as before and then turns the list around, so the order is the exact mirror of the old one (within one millisecond too). `HISTORY_PAGE = 15`. `historyWindow(entries, shown)` returns `{ visible, rest }`.
- `HistoryTab`: `useState(HISTORY_PAGE)` for how many show. `ItemPanel` is keyed by the item id, so another card starts over. The button is a `.hg-btn` with the class `.hg-hist-more`, centred one list gap under the list.
- Copy: `vinnubord.history.more`, English "Show more ({{count}} older)", Icelandic "Sjá fleiri ({{count}} eldri)".
- A new entry that arrives while the tab is open lands on top and the oldest shown one moves behind the button.

## Claude's calls (not asked)

- Entries marked "nýtt" get no special treatment: with more than 15 unread the older ones are behind the button. Told to Heimir with the design.
- After the last press the button is gone and focus goes back to the document. The browser keeps its place, so Tab goes on to the chat field.
- The page size is one constant for the first view and for each press.
