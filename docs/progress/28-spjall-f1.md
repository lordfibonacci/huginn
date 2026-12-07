# 28. Spjall F1: the thread in the action reader

Plan: `docs/superpowers/plans/2026-12-07-spjall-f1-thradur-i-lesara.md`. Huginn card `03a9bf9a`, plan row `783e083b`. No migration.

## What was wrong

Plans E1 and E2 put chat in an action in the database, the shared rules and the CLI (`asks`, `reply_to`, `askOf`, `comment reply`), but on the web nobody could write in an action without closing it. A question to Claude had to go in the card chat or in a closing answer, and nothing showed that an action waited on Claude.

## What was built

- `lib/chat.ts` and `lib/api.ts`: a chat row carries `asks`; `threadRows` builds the rows of one action's thread (no "new" row, `asks` only on a question by a person, never on one by the service user); `addActionComment` writes one message into an action (`action_id`, `asks`).
- `ActionThread` (`components/panel/ActionThread.tsx`) sits at the end of the reading column of `ActionReader`, above the fixed answer area: the label "Spjall um handtakið", the messages as chat bubbles in the card chat markup (a question by a person carries the chip "Spurning"), one field (`THREAD_MAX`, 4000 characters) and two buttons, "Spyrja Claude" (a question, `asks`) and "Vista athugasemd" (a note). While a question waits the line "Spurningin er hjá Claude ..." stands under the buttons and the reader's bar reads "Spurt, bíður Claude". "Spyrja Claude" shows only when the project has a service user (plan amendment on main). A closed action shows its thread without a field, and nothing at all when its thread is empty. Both buttons and the field lock while a message is sent; the sent message appears when the board refetches, no row is added locally. The field and the compose block scroll into view on focus and after a send, and once more when the viewer's own sent row arrives with the refetch (a flag set by the send, read by an effect on the thread length), so the row does not push the buttons under the answer area.
- `pendingAsks` in `lib/thread.ts` and `cli/lib/thread.mjs` reads the whole thread: an unanswered question survives closing and reopening the action (Heimir, 2026-12-07). `replyOf` still counts only messages after `reopened_at`; the comment above it in both copies says so.
- `MinePanel`: the folded group "Spurt, bíður Claude (n)" after the main list and before "Frestað", fed by `mineAsked`. A row shows the title, "spurt <when>", the card title and the snooze day if any, and opens `ActionReader`. The head count and the top bar count stay `mineNow`.
- Strings: seven keys under `vinnubord.panel.act` (the thread) and `vinnubord.mine.asked`, `vinnubord.mine.askedSet`, a new `vinnubord.mine.lead`, set by hand in `en.json` and `is.json` and pinned in `.is.cache.json` (see R1).
- CSS: `--hg-ar-thread-gap` and `--hg-ar-thread-chip-gap`, the thread block after `.hg-ar-closed`, and the compose textarea joins the answer textarea rules. The message bodies use the base `.hg-msg-body` rule as in the card chat (no thread override).

930 vitest tests, `npm run build` green.

## Rulings

- R1: the Icelandic values of this plan were written into `is.json` by hand, verbatim from the plan, and translate was not run after Task 2. The real cost is that a later `npm run translate` replaces a hand value whose key has no cache entry. The ten keys are now pinned: the cache `.is.cache.json` is gitignored, so the worktree holds a copy of main's file, the fix wave wrote the ten entries (hash of the English value, the `is.json` value) into that copy, `npm run translate -- --dry-run` prints 0 to translate, and after the merge the copy goes back to main's checkout. If wrong, a later translate run retranslates the keys and loses the hand Icelandic.
- R2: a question asked before a close, surviving the reopen and then answered after the reopen with no new question, gives `replyOf` null, so no "Claude svaraði" mark. Kept literal to spec 6; the mark is drawn by plan F2 and changing `replyOf` is a spec decision. A test pins the literal outcome. Heimir has been asked (action `453edc82` on card `03a9bf9a`). The reviewer's proposed rule for F2: a question counts for the mark if it was asked after `reopened_at` or was still pending at `reopened_at`. F2 must not draw the mark before Heimir answers. Cost if wrong: one rule change in `replyOf` (both copies) and a test.
- R3: a note by the service user answers a pending question, by spec 6, no change: people never see it, and sessions write through the CLI. Cost if wrong: a small guard.
- R4: Task 4's own review was folded into the Fable whole branch review.

## Walk

On the worktree preview against the live database, signed in as the smoke user (the Claude service user), on the scratch card `93edabe1` (dropped afterwards), at 1440 by 900 and 390 by 844. Port 4173 was taken by another worktree's preview, so the walk ran on 4174.

- Pass at both widths: the thread with the question bubble, Heimir's name, the time and the chip, the field, both buttons, the waiting line and the bar; Claude's answer from `comment reply --to` appears without a reload, the waiting line goes and the bar reads "Handtak 1 af 2"; a double press of "Spyrja Claude" with 4000 characters and no space writes one row, the bubble wraps inside the column and the field takes no 4001st character; the `yesno` action keeps the field and the answer area usable, and after Já it shows the answer and its thread without a field; the closed action with an empty thread shows no thread; after "Breyta svari" the group "Spurt, bíður Claude (1)" is folded under the main list, its row opens the reader; at 390 the focused field scrolls the column so both buttons are in view above the answer area.
- At 390 only: after "Breyta svari" the question asked before the close was still pending (the reopen rule). At 1440 a new question was seeded after the reopen, so the rule was not seen there.
- Not as written, step 2: a note saved by the viewer did not keep the bar on "Spurt, bíður Claude". The viewer is the service user, and a service message without `reply_to` answers every question before it, so the note cleared the question. A person's note does not. The question was seeded again to walk step 3.
- A sent message shows after the refetch, two to seven seconds after the press; the field clears at once.
- At 1440, after a send that pushed the column down, the two buttons slipped under the answer area (buttons bottom 817, answer area top 775): the scroll ran before the new row arrived. Fixed in the fix wave: the block is scrolled into view again when the row arrives. Walked again on a new scratch card (`c7468068`, dropped) with a scrolling column: at 1440 by 900 the row came 2.5 s after the write, the column scrolled from 282 to 295 and the buttons ended at 775 with the answer area at 776 (788 without that scroll); at 390 by 844 the buttons ended at 736 with the answer area at 737, no extra scroll needed. The viewer is the service user, so the note cleared the waiting line in both runs; for a person the line stays and the same scroll brings it into view.
- An asked action opened from the group has no next navigation, like Frestað.

## Reviews

- Task reviews of 1, 1b, 2 and 3 on Opus, all clean (minors carried to the final review).
- Task 4's review folded into the Fable whole branch review.
- Fable whole branch review: "With fixes" (I1 scroll after a send, I2 strings not pinned, M1 to M6).
- Fix wave: one round on Opus.
- Re-review of the fix wave on Fable: all findings addressed, no new breakage. Its one docs residue (open item 4) was fixed by the controller. Two Minor notes on the scroll flag, kept: the flag is spent on the next new row whoever wrote it, so at worst one scroll is missed or one extra scroll pulls the reader back to the field within the same action.

## What Heimir checks

1. On huginn.pro open an action and write in the field under "Spjall um handtakið".
2. "Spyrja Claude" sends the action to Claude: it leaves "Hjá þér núna" and moves to the group "Spurt, bíður Claude".
3. "Vista athugasemd" leaves a line and the action stays with him.
4. On his phone: check whether the keyboard covers the two buttons (the iOS keyboard is the only thing Claude cannot test).

## Open

1. A message of the service user without `reply_to` answers every pending question, so a note Claude saves on the web (signed in as the service user) clears the question. Sessions answer through the CLI, so it shows only when the service user uses the web. Kept by ruling R3.
2. Fixed in the fix wave: after a send the compose block slipped under the answer area on a wide screen because the scroll ran before the new row arrived. It is now scrolled into view again when the row arrives.
3. An asked action opened from the group "Spurt, bíður Claude" has no next navigation (the sequence is `mineNow` only), the same as Frestað.
4. `replyOf` after a reopen (R2): Heimir has been asked in action 453edc82 on card 03a9bf9a; plan F2 settles the rule and must not draw the mark before he answers.
5. `threadRows` treats only a participant as a person for the chip, while `pendingAsks` counts anyone who is not the service user, so a question by a former participant is pending but shows no chip. No test for a question by a non participant.
6. `threadRows` builds `byUser` twice. `linkify` is copied in `ActionThread`, `ChatTab` and `ActionReader`'s `Text`: extract it when F2 touches the Saga tab. (The comment above `replyOf` and the test of the reopen then answer case were added in the fix wave.)
7. Items 5 and 6 of `docs/progress/27-spjall-e2.md` were addressed to F1 and are passed on again, home: plan F2. They are the `STATUS_NOTE` text in `cli/lib/format.mjs` and the sort of a service user's own action with a Claude reply.
8. M4: the asked row in "Hjá þér núna" reads only the action's own snooze, so an asked action on a card snoozed by its own day shows no day (`mineSnoozed` shows the later of the two).
9. M5: the waiting line "Handtakið kemur aftur á listann þinn" shows also to a viewer who is not the action's owner.
10. M6: no sign that a message went for the 2 to 7 s before the refetch, the same as the card chat. Watch Heimir's reaction.
11. Item 5 is to be settled before F2 draws the Spurt chip from `askOf`.
12. The full path as a person was never walked in one piece: the web write ran as the service user and a person's question was seeded by SQL, so Heimir's checks are the first real run.
