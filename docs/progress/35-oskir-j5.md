# 35. Óskir J5: pictures in chat and the help line

Plan: `docs/superpowers/plans/2026-12-08-oskir-j5-mynd-i-spjalli.md`. Spec: `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, sections 5.6 and 5.7. Huginn card `03a9bf9a`, plan row `6cae0c38`. Migration 0022. Plan J5 of six (J6 lets Claude read the pictures).

## What was built

A picture can be pasted (Ctrl+V) or chosen with a small button into the thread of an action and into the chat of a card. It shows as a thumbnail in its bubble and counts nowhere as a document. The thread of an action carries one grey line that tells "Spyrja Claude" from "Vista athugasemd".

- Migration `0022_hg_chat_pictures`: `hg_files.comment_id` (uuid, null) points a file row at its chat message, with a composite foreign key `(comment_id, project_id)` to `hg_comments` on delete cascade. A picture has no `repo_path`. Trigger `hg_files_comment_trg` refuses a picture whose message is on another card or on a module and freezes `comment_id` and `item_id` of a picture on update. `hg_log_event` logs no `file.added` or `file.updated` for a picture, so it is never unread as "+1 skjal". `npm run smoke:hg` scenario 20 covers it.
- Rules (`src/vinnubord/lib/pictures.ts`): PNG, JPEG, WebP or GIF, at most 10 MB each and 4 a message. Anything else reads `Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.`, a fifth picture `Mest 4 myndir í einum skilaboðum.` A pasted bitmap is named `skjaskot-<day>-<clock>.png`. A paste that also carries text is a text paste, so a paste from Word or Excel adds no picture.
- Not a document (`isPicture`, `documentFiles`, `picturesByComment` in `lib/files.ts`, the CLI copy `cli/lib/files.mjs`, pinned by the parity test): the Skjöl tab and its count, the card's file chip, the search index, the last movement clock, `estimateCardHeight`, the mirror's file list and copies read documents only. `pull --json` and `filterSince` keep the raw rows for J6.
- Writing (`writeMessage` in `lib/api.ts`, used by `addComment` and `addActionComment`): the pictures go to storage, then the message, then one row per picture, then one `announce`. A picture whose upload fails stops the send and nothing is written. A picture whose row fails is removed from storage; the message stands, the error names the picture (`PicturesLost`) and the picture stays waiting for a second send. A message may have an empty text when it has a picture.
- Compose (`useComposePictures`, `ComposePictures` with `PictureTray` and `PictureButton`): the waiting pictures stand above the field with a remove button each, and either chat button is enabled by a picture alone.
- Bubbles (`MessagePictures`, `usePictureUrls`): a bubble looks its pictures up by the comment id and draws fixed size thumbnails from signed urls kept for the life of the tab (asked again after 45 minutes, and when a thumbnail fails to load only if its url is older than 45 minutes: a fresh url that fails is left alone so a broken picture cannot loop). A click opens a fresh url in a new tab. A message with neither text nor picture is not drawn. A card line whose last message has only a picture reads "mynd".
- The help line (`.hg-ar-help`, `threadHelp` and `threadHelpNote`): under the two buttons of an action's thread. Without a service user on the board only the note sentence shows.
- Module comments take no pictures and Claude sends none.

1088 vitest tests, `npm run build` green, `npm run smoke:hg` printed `ok 20/20`.

## The migration

Applied through the MCP `apply_migration` on 2026-12-08 by the controller after the Task 1 review read the SQL (the connector did not decline it). Additive: one nullable column, a check, an index, a unique key on `hg_comments`, one trigger, and `hg_log_event` redefined. Compatible with the code on main before the merge: until the merge nothing writes `comment_id`.

## Rulings

- The Task 1 implementer writes the migration, README and smoke but does not apply; the controller applies after the task review read the SQL, then runs the smoke. Cost if wrong: one extra round trip.
- No `aria-describedby` on the help line: spec 5.6 asks only for a visible grey line. Cost if wrong: screen reader users read it after the buttons.
- `lib/files.ts` Minors (type narrowing, an unreachable `?? 'png'`) left as they are. Cost if wrong: none.
- The CLI reads `Boolean(comment_id)` and the web a string check: plan text, equal on every value a uuid column holds, and the parity test covers `''` and an absent key. Cost if wrong: none.
- A picture row keeps the `item_id` the client sent, not the stored message's: the storage path is fixed before the message exists, and nothing moves an action between cards today. Cost if wrong: every picture of such a message is lost while the message stays.
- The results of `bucket.remove` stay unchecked, as in `uploadFile`. Cost if wrong: an orphan object in storage.
- One `createSignedUrls` request per message, and the fallback link keeps a url that expires, as the Skjöl tab does. Cost if wrong: a few more requests on a chat with many pictures.
- A late picture may scroll a reader who scrolled up to the bottom (the same rule as a new row before). Cost if wrong: one unwanted scroll.

## Walk (Task 12)

On the worktree's preview (port 4174, 4173 was held by another worktree) at 1440 by 900 and 390 by 844, signed in as the service user C, on the scratch card `ade136a6` "Prófanir: mynd í spjalli J5" with the action `e9834ae8` "Prófun: mynd í þræði". A paste is a `ClipboardEvent` with a canvas picture, the picture button a `setInputFiles` on its hidden input, and a failed write a `page.route` that aborts the POST. 11 of 12 items passed.

1. The help line stands under the two buttons with the verbatim text, grey; at 390 it wraps inside the panel (three lines, no horizontal overflow).
2. A paste puts one thumbnail above the field with "Taka skjaskot-2026-12-08-1222.png burt", both buttons enabled with an empty field; remove takes it away and disables both.
3. "Sjá mynd" with a picture: one bubble with the text and one thumbnail, field and tray empty. SQL: one row `skjaskot-2026-12-08-1222.png` with body `Sjá mynd`; `file.added` events 0.
4. A picture alone, "Spyrja Claude": a bubble with only the thumbnail (`hg-msg-pics-alone`, no text block). SQL: body `''`, asks `true`.
5. A thumbnail click opened a new tab under `/storage/v1/object/sign/hg-files/` showing the 640 by 400 picture.
6. Five files: four thumbnails and `Mest 4 myndir í einum skilaboðum.`; the PDF and the 10485761 byte file: `Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.` and still four. "Vista athugasemd": one bubble with four thumbnails. Failed in one part: at 390 the four thumbnails stand one per row, not two in a row. The bubble is at most 82% of the thread (284 px), so its picture row is 258 px wide after the padding, and two thumbnails of 132 px with a 6 px gap need 270 px. Fixed after the walk: below 768 px the thumbnail is 108 by 79 px, so two need 222 px; the tightest row is a card's chat at 360 px, 228 px, so they stand side by side down to a 360 px wide phone. Not walked again in the browser; Heimir sees it on his phone. At 1440 they stand three and one.
7. A paste with `text/plain` beside the picture adds no thumbnail.
8. The card's chat: picture and `Mynd á spjaldi`, Enter at 1440 and "Senda" at 390. The panel is on Spjall, the bubble holds the text and the thumbnail, the field and tray are empty and the chat stands at the bottom.
9. The tab reads "Skjöl" with no number and "Engin skjöl ennþá."; the card on the board carries no file chip (only "1 hjá þér"); the board search for `skjaskot` dims the card (it lights for "mynd í spjalli J5").
10. `sync --dry-run --out .playwright-mcp/j5-mirror` lists only `profanir-mynd-i-spjalli-j5-ade136/item.md` for the card, and no line holds `skjaskot`.
11. With the row POST aborted: the bubble shows "Mynd sem bregst" without a picture, the error reads `Skilaboðin voru send en ekki tókst að vista skjaskot-2026-12-08-1223.png.`, the field is empty and the picture waits. SQL: 6 storage objects and 6 rows under the card. The route off, "Vista athugasemd": a second bubble with only the picture. With the upload aborted: `Gat ekki hlaðið myndinni upp.: Failed to fetch`, no bubble, `Fer ekki` and the picture stay.
12. A module panel: a paste adds no thumbnail and the field has no picture button.

Screenshots in `.playwright-mcp/shots/` (gitignored): `j5-3-wide.png`, `j5-3-phone.png`, `j5-6-wide.png`, `j5-6-phone.png`, `j5-8-wide.png`, `j5-8-phone.png`, `j5-9-search.png`. The card was then dropped (`item set --status dropped --force`).

## What Heimir checks

1. Paste a real screenshot with Ctrl+V into the thread of an action and into the chat of a card.
2. Choose a picture with the picture button on the phone, a photo from the camera roll too.
3. Click a thumbnail: the picture opens in a new tab.
4. The Skjöl tab and the card's file chip do not count the pictures.
5. On the phone, four pictures in one message stand two by two, in an action's thread and in a card's chat.

## Open

1. The storage object of a picture outlives a deleted message (nothing deletes a message today).
2. A message whose only picture failed stays in the database as an empty message that the web does not draw.
3. The CLI prints such a message and every picture message as a line without the picture until J6. Done in plan J6 (Tasks 1 and 2, the `Mynd:` line).
4. `hg-analyse` lists a chat picture of a card that is still `new` as a file line.
5. Live residue: the walk left 9 picture objects and 9 rows, 7 messages and their history on the dropped scratch card `ade136a6`. Never unread for anyone else; harmless if left.
6. Thumbnails load the full picture (up to 10 MB each, again when the url is signed anew after 45 minutes); the project has no image transforms, and `loading="lazy"` limits it.
7. For J6: `huginn file get` downloads the `storage_path` of any row it is given; it should refuse a row whose path fails `storagePathOk` for its own project and card, the rule the mirror and `putFile` already use, before Claude is told to fetch pictures. Done in plan J6 (Task 2b, `fetchablePath`).
