# 28. Spjall F1: the thread in the action reader

Plan: `docs/superpowers/plans/2026-12-07-spjall-f1-thradur-i-lesara.md`. Huginn card `03a9bf9a`, plan row `783e083b`. No migration.

## What was wrong

Plans E1 and E2 put chat in an action in the database, the shared rules and the CLI (`asks`, `reply_to`, `askOf`, `comment reply`), but on the web nobody could write in an action without closing it. A question to Claude had to go in the card chat or in a closing answer, and nothing showed that an action waited on Claude.

## What was built

- `lib/chat.ts` and `lib/api.ts`: a chat row carries `asks`; `threadRows` builds the rows of one action's thread (no "new" row, `asks` only on a question by a person, never on one by the service user); `addActionComment` writes one message into an action (`action_id`, `asks`).
- `ActionThread` (`components/panel/ActionThread.tsx`) sits at the end of the reading column of `ActionReader`, above the fixed answer area: the label "Spjall um handtakið", the messages as chat bubbles in the card chat markup (a question by a person carries the chip "Spurning"), one field (`THREAD_MAX`, 4000 characters) and two buttons, "Spyrja Claude" (a question, `asks`) and "Vista athugasemd" (a note). While a question waits the line "Spurningin er hjá Claude ..." stands under the buttons and the reader's bar reads "Spurt, bíður Claude". "Spyrja Claude" shows only when the project has a service user (plan amendment on main). A closed action shows its thread without a field, and nothing at all when its thread is empty. Both buttons and the field lock while a message is sent; the sent message appears when the board refetches, no row is added locally. The field and the compose block scroll into view on focus and after a send.
- `pendingAsks` in `lib/thread.ts` and `cli/lib/thread.mjs` reads the whole thread: an unanswered question survives closing and reopening the action (Heimir, 2026-12-07). `replyOf` still counts only messages after `reopened_at`.
- `MinePanel`: the folded group "Spurt, bíður Claude (n)" after the main list and before "Frestað", fed by `mineAsked`. A row shows the title, "spurt <when>", the card title and the snooze day if any, and opens `ActionReader`. The head count and the top bar count stay `mineNow`.
- Strings: seven keys under `vinnubord.panel.act` (the thread) and `vinnubord.mine.asked`, `vinnubord.mine.askedSet`, a new `vinnubord.mine.lead`, set by hand in `en.json` and `is.json`.
- CSS: `--hg-ar-thread-gap` and `--hg-ar-thread-chip-gap`, the thread block after `.hg-ar-closed`, and the compose textarea joins the answer textarea rules.

929 vitest tests, `npm run build` green.

## Rulings

- R1: `npm run translate` in a worktree without `.is.cache.json` retranslates every key, so the Icelandic values of this plan were added to `is.json` by hand and translate was not run after Task 2. If wrong, nothing is lost: the values are verbatim from the plan either way.
- R2: a question asked before a close, surviving the reopen and then answered after the reopen with no new question, gives `replyOf` null, so no "Claude svaraði" mark. Kept literal to spec 6; the mark is drawn by plan F2 and changing `replyOf` is a spec decision. Cost if wrong: one rule change in `replyOf` (both copies) and a test.

## Walk

On the worktree preview against the live database, signed in as the smoke user (the Claude service user), on the scratch card `93edabe1` (dropped afterwards), at 1440 by 900 and 390 by 844. Port 4173 was taken by another worktree's preview, so the walk ran on 4174.

- Pass at both widths: the thread with the question bubble, Heimir's name, the time and the chip, the field, both buttons, the waiting line and the bar; Claude's answer from `comment reply --to` appears without a reload, the waiting line goes and the bar reads "Handtak 1 af 2"; a double press of "Spyrja Claude" with 4000 characters and no space writes one row, the bubble wraps inside the column and the field takes no 4001st character; the `yesno` action keeps the field and the answer area usable, and after Já it shows the answer and its thread without a field; the closed action with an empty thread shows no thread; after "Breyta svari" the question stays (the reopen rule) and the group "Spurt, bíður Claude (1)" is folded under the main list, its row opens the reader; at 390 the focused field scrolls the column so both buttons are in view above the answer area.
- Not as written, step 2: a note saved by the viewer did not keep the bar on "Spurt, bíður Claude". The viewer is the service user, and a service message without `reply_to` answers every question before it, so the note cleared the question. A person's note does not. The question was seeded again to walk step 3.
- A sent message shows after the refetch, two to seven seconds after the press; the field clears at once.
- At 1440, after a send that pushes the column down, the field stays in view but the two buttons slip under the answer area. At 390 after a short note they stayed in view.
- An asked action opened from the group has no next navigation, like Frestað.

## Reviews

(filled in by the controller)

## What Heimir checks

1. On huginn.pro open an action and write in the field under "Spjall um handtakið".
2. "Spyrja Claude" sends the action to Claude: it leaves "Hjá þér núna" and moves to the group "Spurt, bíður Claude".
3. "Vista athugasemd" leaves a line and the action stays with him.
4. On his phone: check whether the keyboard covers the two buttons (the iOS keyboard is the only thing Claude cannot test).

## Open

1. A message of the service user without `reply_to` answers every pending question, so a note Claude saves on the web (signed in as the service user) clears the question. Sessions answer through the CLI, so it shows only when the service user uses the web.
2. After a send the compose block can slip partly under the answer area on a wide screen: the scroll runs before the new row arrives with the refetch.
3. An asked action opened from the group "Spurt, bíður Claude" has no next navigation (the sequence is `mineNow` only), the same as Frestað.
4. `replyOf` after a reopen (R2), for plan F2.
5. `threadRows` treats only a participant as a person for the chip, while `pendingAsks` counts anyone who is not the service user, so a question by a former participant is pending but shows no chip. No test for a question by a non participant.
6. `threadRows` builds `byUser` twice; `linkify` is copied from `ChatTab` (8 lines of JSX); the comment above `replyOf` does not mention the window split, and the reopen then answer case has no test.
7. Carried from plan E2, still open: the `STATUS_NOTE` text in `cli/lib/format.mjs` (E2 open item 5) and the sort of a service user's own action with a Claude reply (E2 open item 6).
