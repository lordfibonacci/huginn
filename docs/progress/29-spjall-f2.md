# 29. Spjall F2: marks for asked and answered actions

Plan: `docs/superpowers/plans/2026-12-07-spjall-f2-merki.md`. Spec: `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md` (sections 6 and 8). Huginn card `03a9bf9a`. No migration.

## What was wrong

After Spjall F1 a person could ask Claude inside an action, but the action rows on a card and in "Hjá þér núna" looked the same whether a question waited, Claude had answered or nothing had happened. A new message in an action did not mark anything as new, and the Saga tab showed a message in an action as a plain chat line without saying which action it was written in.

## What was built

- `replyOf` (`src/vinnubord/lib/thread.ts` and `cli/lib/thread.mjs`): a question that was still unanswered when the action was opened again counts as asked, so Claude's answer after the reopen lights "Claude svaraði" (Task 0, Heimir's answer "Já" in action 453edc82 on 2026-12-08). Spec 6 says so in the "Opnað aftur" and "Claude hefur svarað" bullets; parity test and boundary tests (a question written at the very moment of the reopen counts as before it).
- Action rows on a card (`ActionList`, Staða tab): an asked row carries the chip "Spurt" in place of the kind chip; an answered row reads "Claude svaraði <when>" in its meta; a snoozed row reads the day it comes back and "Spurt" or the replied text; a thread message newer than the viewer's last read marks the row new.
- "Hjá þér núna" (`MinePanel`): an answered line reads "Claude svaraði <when>" first in its meta (the meta is clamped to two lines, so the mark comes before the card title), and a snoozed row reads the replied text. A person's asked action is not a line: it sits in the folded group "Spurt, bíður Claude (n)" from Spjall F1. An `ask` line, which only the service user has, carries the chip "Spurt" in place of its kind. No new mark in this list.
- `actionRowFresh` in `lib/reads.ts`, a pure function that drives both the new mark on the rows and the heading count in `ItemPanel`, so the count follows the rows.
- Saga tab: `commentLine` in `lib/history.ts` names the action a message was written in, keys `vinnubord.history.commentInAction` ("Claude skrifaði í handtaki, Önnur") and `vinnubord.history.askedInAction` ("Heimir spurði Claude í handtaki, Fyrsta"). `asks` on the service user's messages has no meaning there, as in spec 6.

968 vitest tests, `npm run build` green.

## Rulings of the build

1. Task 0 was added to the plan: Heimir answered action 453edc82 "Já" on 2026-12-08, so a question unanswered at a reopen and answered after it lights "Claude svaraði".
2. The heading count in `ItemPanel` follows the rows marked new: both read `actionRowFresh`.
3. Heimir's other answers in the test actions are recorded on card 03a9bf9a for a later Fable plan, not built here.

## Walk

On the worktree preview against the live database, signed in as the smoke user (the Claude service user), on the scratch card `f2bcd9cf` (dropped afterwards), at 1440 by 900 and 390 by 844. Ports 4173 and 4175 were taken by other previews, so the walk ran on 4176. Screenshots in `.playwright-mcp/shots/`: `f2-step1-wide.png`, `f2-step1-phone.png`, `f2-step4-wide.png`, `f2-step4-phone.png`, `f2-step5-wide.png`, `f2-step5-phone.png`, `f2-step6-gold-*.png` and `f2-step6-lilac-*.png` (both show the coral card, see step 6).

- Step 1, pass at both widths: `Fyrsta` carries "Spurt" and no kind chip, its check box ticks it (the row moves to the closed group, "Gert · C") and unticks it (back with "Spurt", the question still pending after the reopen); `Önnur` carries "Gera" and "Claude svaraði í dag 06:39"; under "Frestað (1)" `Þriðja` reads "Kemur aftur 15. des. · Spurt".
- Step 2, pass at both widths: after a second question was seeded in `Önnur`, without a reload, the row read "Spurt" and no "Claude svaraði".
- Step 3, pass: the rows of `Fyrsta` and `Önnur` were marked "nýtt" on the first open of the card; after the second question in `Önnur` its row was marked new again at both widths without a reload, and the mark was gone after the card was closed and opened again.
- Step 4, pass at both widths: the Saga tab reads "Heimir spurði Claude í handtaki, Fyrsta" (and `Önnur`, `Þriðja`) with the question under it, and "Claude skrifaði í handtaki, Önnur" with "Svar."; the Spjall tab reads "Engin skilaboð enn" and has no dot.
- Step 5, pass at both widths: in "Hjá þér núna" `Önnur` stands first with "Claude svaraði í dag 06:46" in its meta. At 390 the meta was cut with an ellipsis after "Claude svaraði í dag"; fixed in the fix wave, which put the mark first (see Reviews).
- Step 6, not as written: after the actions and `waiting_on` were handed to Heimir and a third question was seeded in `Önnur`, the card read "Bíður Heimir" with the coral tone and "3 hjá þér", with and without a reload; after `Fyrsta` was answered it read "Bíður Heimir", coral, "2 hjá þér". The viewer is the service user: it has one `ask` line in "Hjá þér núna" per asked action, so `day.mine` holds the card and `itemTone` gives coral before gold, and `itemStatusLabel` shows "Bíður Claude, spurt í handtaki" only when the card is not in `day.mine`. That order is E1's design; the gold card and the label can only be seen by a person who is not the service user.

## Reviews

- Task 0 (replyOf after a reopen): Opus review, approved; three minors fixed in f944da6.
- Task 1 (marks on rows): Opus review found one Important, the heading count of new actions no longer matched the rows marked new; fixed in bdda5e0 with `actionRowFresh`, Sonnet re-review clean.
- Task 2 (Saga names the action): Opus review, approved; three minors fixed in f944da6.
- Task 3 (walk and docs): its review was folded into the Fable review of the whole branch.
- Fable review of the whole branch: with fixes. Two Important (the "Claude svaraði" mark clipped on a phone in Hjá þér núna, moved first; this doc promised a chip in Hjá þér núna that is not there) and three Minor (strings list and rule paragraph in CLAUDE.md, the Spurt chip on the service user's ask lines), all fixed in the fix wave; a fourth Minor, `threadsByAction` recomputed in ItemPanel, was rejected as cheap and in line with the file. Fable reviewed the fix wave and found it clean.

Fix wave rewalk of step 5 on a new scratch card `c1598938` titled "Prófanir: merki í handtökum, löng fyrirsögn" (dropped afterwards), port 4176: at 1440 by 900 and 390 by 844 the answered line reads "Claude svaraði í dag 06:57 · Prófanir: merki í handtökum, löng fyrirsögn · sett í dag 06:57"; at 390 the clamp cuts only the tail ("löng fyrirsögn ·…"), the mark shows whole. The service user's `ask` line for the other action carries "Spurt" (`hg-kind-asked`). Screenshots `f2-fix-step5-wide.png` and `f2-fix-step5-phone.png`.

## What Heimir checks

1. On huginn.pro ask Claude in an action of his own: on the card the row carries "Spurt" in place of its kind; in "Hjá þér núna" it leaves the list and sits under "Spurt, bíður Claude (n)".
2. When a session has answered, the row reads "Claude svaraði" with the time and stands first in "Hjá þér núna", until he asks again or closes it.
3. A new message in an action marks its row as new on the card's Staða tab the next time he opens the card, and the mark is gone on the open after that.
4. The Saga tab names the action each message was written in.
5. A card where he has asked in every action he can act on is gold and reads "Bíður Claude, spurt í handtaki" (the walk could not show this, step 6).

## Open

1. Walk step 6 could not be seen as written: signed in as the service user, the card stays coral with "Bíður Heimir" because the service user's own `ask` lines put it in `day.mine`, which wins over `day.asked` in `itemTone` and `itemStatusLabel`. Heimir's check 5 is the first run of it as a person.
2. The first walk run left `Fyrsta` closed for a minute (the harness unticked a row inside a folded group); it was opened again through the web, so `Fyrsta` was reopened twice in the walk. No product effect.
