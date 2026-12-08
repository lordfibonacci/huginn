# Óskir J5: pictures in chat and the help line. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A picture can be pasted or chosen into the thread of an action and the chat of a card, shows as a thumbnail in its bubble and counts nowhere as a document, and the thread of an action explains its two buttons in one grey line.

**Architecture:** A picture is an `hg_files` row that points at its message through a new column, `comment_id`; the bucket, the access rules and `huginn file get` stay as they are. One predicate (`documentFiles`) keeps such rows out of everything that lists or counts documents, on the web and in the CLI. The compose side is one hook and two small components shared by the two chat fields. The write goes storage, message, rows, and follows the shape of plan J2, so a bubble shows with its pictures as soon as the database has taken them.

**Tech Stack:** Postgres (Supabase, plpgsql, Storage), TypeScript, React, vitest, the Node CLI, Playwright for the walk.

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, sections 5.6 and 5.7. Huginn card `03a9bf9a` on the board `metta`. Plan J5 of six. **Needs plans J1 and J2 on main:** this plan changes `addComment` and `addActionComment` in `lib/api.ts` as J2 left them (they return their row and `announce` it) and extends `LocalRow` and `WriteBoard` of `lib/localWrites.ts`. J6 follows it (the `Mynd:` line in the CLI). J3 and J4 can be built beside it: J3 also touches `MinePanel.tsx`, and J4 `ItemPanel.tsx` and `HistoryTab.tsx`, in other lines, which a rebase merges.

**One addition to the design's plan table (decided by the planner after the design was approved):** J5 also makes the CLI mirror and the CLI's card file count skip picture rows (Task 5). Without it a `huginn sync` run between J5 and J6 would copy pasted pictures into the repo the mirror is written to, which the design forbids. Printing the line `Mynd: ... #id` under a message (design 5.8) is not in this plan: that is J6.

## Global Constraints

- The migration is additive: no DROP, no DELETE. It is applied with the Supabase MCP tool `apply_migration` on project `czdjxtsjgughimlazdmu`, name `0022_hg_chat_pictures`. Confirm the project ref with `list_projects` first. Never `supabase db push`. If the connector declines it, stop and report BLOCKED. The number is the next free one at build time (0022 when J1 took 0021): if `ls supabase/migrations` shows otherwise, use the next free number in the file name, the header comment, the apply name, the README line and the CLAUDE.md bullet.
- The smoke scenario takes the number one above the highest in `scripts/hg-smoke.mjs` at build time (20 when J1 added 19). This plan writes it as 20.
- Touch only `hg_` objects.
- Where: the thread of an action and the chat of a card. A module comment takes no picture, and Claude sends none (no CLI command writes one).
- Limits, verbatim from the design: at most 4 pictures a message, each at most 10 MB (10485760 bytes), types PNG, JPEG, WebP and GIF. Anything else gets `Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.` A pasted picture without a name of its own is called `skjaskot-2026-12-08-1432.png` (day and clock, local time).
- Order of writes, fixed by the design: the pictures go to storage (bucket `hg-files`, path `<project id>/<item id>/<uuid>_<safe name>`, the form `uploadFile` uses), then the message, then one `hg_files` row per picture with `comment_id`. Whatever fails after a picture reached storage takes that picture out of storage. A message that went in stays.
- A message may have an empty text when it has a picture (`hg_comments.body` is `''`).
- A row with `comment_id` is never a document: not on the Skjöl tab, not in its count, not in the card's file chip, not in the search index, not in the last movement clock, not in the mirror's file list, never copied to `docs/huginn/`. `pull --json` and `filterSince` keep the raw rows on purpose: J6 reads them.
- The screen never shows a write the database refused: `announce` comes after the write succeeded (J2). A new or changed write keeps `Promise<void>`.
- Known gap, left alone: `hg-analyse` lists a chat picture of a card that is still `new` as a file line.
- Pure logic lives in `src/vinnubord/lib/` with a vitest file beside it, tests first. Test files import from `vitest` explicitly. The CLI copy of a web rule is kept equal by `cli/lib/parity.test.mjs`.
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here, commit both. The five new keys are hand written Icelandic and must not be retranslated. Error texts in `api.ts` and `lib/pictures.ts` are hard coded Icelandic like the ones beside them.
- Rules in `vinnubord.css` read only `--hg-*` tokens; new values go in the Chat token block. No coloured left rail and no tinted bordered box anywhere: bubbles and thumbnails carry no border, stripe or bar. Icons are inline SVG.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j5 -b oskir-j5` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Migration 0022, smoke scenario 20 | `supabase/migrations/0022_hg_chat_pictures.sql` (new), `supabase/migrations/README.md`, `scripts/hg-smoke.mjs` | M |
| 2. The help line | `src/vinnubord/components/panel/ActionThread.tsx`, `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | S |
| 3. The rules | `src/vinnubord/lib/types.ts`, `files.ts`, `files.test.ts`, `recent.test.ts`, `pictures.ts` (new), `pictures.test.ts` (new) | M |
| 4. Not a document, on the web | `src/vinnubord/lib/panel.ts`, `panel.test.ts`, `recent.ts`, `recent.test.ts`, `search.ts`, `search.test.ts`, `src/vinnubord/components/ItemPanel.tsx` | M |
| 5. Not a document, in the CLI | `cli/lib/files.mjs` (new), `cli/lib/mirror.mjs`, `mirror.test.mjs`, `cli/lib/write.mjs`, `write.test.mjs`, `parity.test.mjs` | M |
| 6. The writes | `src/vinnubord/lib/api.ts`, `localWrites.ts`, `localWrites.test.ts` | M |
| 7. The tray and the picture button | `src/vinnubord/hooks/useComposePictures.ts` (new), `src/vinnubord/components/panel/ComposePictures.tsx` (new), `vinnubord.css`, `en.json`, `is.json` | M |
| 8. The two chat fields | `src/vinnubord/components/panel/ActionThread.tsx`, `CommentBox.tsx`, `src/vinnubord/components/ItemPanel.tsx` | S |
| 9. The thumbnails | `src/vinnubord/hooks/usePictureUrls.ts` (new), `src/vinnubord/components/panel/MessagePictures.tsx` (new), `vinnubord.css` | M |
| 10. The two chats draw them | `src/vinnubord/components/panel/ChatTab.tsx`, `ActionThread.tsx`, `ActionReader.tsx`, `src/vinnubord/components/ItemPanel.tsx`, `MinePanel.tsx` | M |
| 11. A message with only a picture, outside the chat | `src/vinnubord/components/ItemCard.tsx`, `src/vinnubord/components/panel/HistoryTab.tsx`, `en.json`, `is.json` | S |
| 12. The walk and docs | `CLAUDE.md`, `cli/README.md`, `docs/progress/NN-oskir-j5.md` (new) | M |

Three tasks count more than five files and are not split. Task 3 is two small rule files with their tests and two test factories that must gain the new column for `tsc -b` to pass, under 150 lines together, and every later task needs both. Task 4 is one predicate laid into four places, each a one line change with one test: a reviewer judges the list against the design's list in one read. Task 5 is the same predicate at two call sites of the CLI, bound to the web by the parity test: half of it does not pass that test.

Full profile (a migration with a trigger, writes to storage, a component the item panel and the module panel share): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 2, 3, 4, 5, 8, 10 and 11 on Sonnet (the code, the markup and the tests are in the plan). Tasks 1, 6, 7, 9 and 12 on Opus (a trigger, failure paths against storage, two hooks with state, the walk). Reviews on Opus.

## Review Focus

1. A paste from Word or Excel carries the text and a picture of that text. The text must be pasted and no picture taken. Test: `pictures.test.ts` "a paste that carries text is a text paste"; walk item 7.
2. A picture whose row cannot be written after the message went in: the message stays, the object leaves storage, the error names the picture and the picture still waits above the field. Check: walk item 11; the reviewer of Task 6 reads the three failure branches of `writeMessage`.
3. A `huginn sync` run before J6 is built must not copy a pasted picture into the repo or list it under `## Skrár`. Test: `mirror.test.mjs` "a picture in a message is neither listed nor copied"; walk item 10.
4. A message with only a picture: its bubble has no empty text block, the card's fresh line reads "H: mynd" and the Saga tab shows no empty box. Check: walk item 4 for the bubble; the reviewer of Task 11 reads the two changed lines.
5. On another viewer's board the message can arrive a moment before its picture rows. No empty bubble may flash, and a chat that stood at the bottom must stay there when the picture comes. Check: the reviewer of Task 10 reads the skip rule and the dependency list of the last effect in `ChatTab`.
6. Five pictures, a picture over 10 MB, a PDF, an iPhone photo in HEIC: one of the two error texts, and nothing is uploaded. Tests: `pictures.test.ts` "the fifth picture is refused", "a picture over 10 MB is refused", "another type is refused"; walk item 6. A real HEIC photo is Heimir's check on his phone.
7. A panel left open for more than an hour: a thumbnail drawn again must load, and a click must still open the picture. Test: `pictures.test.ts` "a url older than the reuse time is asked again"; the reviewer of Task 9 reads `open`, which asks a fresh url on every click.
8. A module comment must take no picture. Check: walk item 12.

---

### Task 1: Migration 0022 and smoke scenario 20

**Files:**
- Create: `supabase/migrations/0022_hg_chat_pictures.sql`
- Modify: `supabase/migrations/README.md`, `scripts/hg-smoke.mjs`

**Interfaces:**
- Produces: `hg_files.comment_id` (uuid, null). A row with it logs no `file.added` and no `file.updated` event, sits on the card of its message, and goes when the message is deleted.

- [ ] **Step 1: Write the migration.** The first part verbatim:

```sql
-- 0022_hg_chat_pictures
-- A picture pasted or chosen into a chat message is an hg_files row that
-- points at its message (spec 2026-12-08-oskir-eftir-profun-design.md, 5.7).
-- Additive only. Such a row is no document: it logs no file event here, and
-- the web and the CLI leave it out of every file list and count.

alter table hg_comments add constraint hg_comments_id_project_key unique (id, project_id);

alter table hg_files add column comment_id uuid;

alter table hg_files
  add constraint hg_files_comment_id_fkey
    foreign key (comment_id, project_id) references hg_comments (id, project_id) on delete cascade,
  add constraint hg_files_comment_check check (comment_id is null or repo_path is null);

create index hg_files_comment_idx on hg_files (comment_id);

-- 1. A picture lives on the card of its message and never changes message, and
-- a document never becomes a picture. Runs as the caller: a participant can
-- read hg_comments. A message on a module has no card and takes no picture.
create or replace function hg_files_comment()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_item uuid;
begin
  if tg_op = 'UPDATE' then
    new.comment_id := old.comment_id;
    if old.comment_id is not null then
      new.item_id := old.item_id;
    end if;
    return new;
  end if;
  if new.comment_id is null then
    return new;
  end if;
  select c.item_id into v_item
    from hg_comments c
   where c.id = new.comment_id and c.project_id = new.project_id;
  if not found then
    raise exception 'hg: comment_id is not a message of this project' using errcode = '22023';
  end if;
  if v_item is null or v_item is distinct from new.item_id then
    raise exception 'hg: comment_id is not a message on this card' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function hg_files_comment() from public, anon, authenticated;

create trigger hg_files_comment_trg
  before insert or update on hg_files
  for each row execute function hg_files_comment();
```

Then `hg_log_event()` redefined with `create or replace`, copied whole from its latest definition in the migrations folder (find it with `grep -ln "function hg_log_event" supabase/migrations/*.sql`, the highest number wins: 0020 at the time of writing) under the comment `-- 2. Events: a picture in a message logs no file event, its message's comment.added is enough. Otherwise as in 0020.`, with exactly this change. The `hg_files` branch becomes:

```sql
  elsif tg_table_name = 'hg_files' then
    if new.comment_id is not null then
      -- A picture in a message is no document (0022).
      null;
    elsif tg_op = 'INSERT' then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.uploaded_by), 'file.added',
              jsonb_build_object('name', new.name, 'file_id', new.id));
    elsif new.storage_path is distinct from old.storage_path then
      insert into hg_events (created_at, project_id, item_id, actor, kind, data)
      values (clock_timestamp(), new.project_id, new.item_id,
              coalesce(v_uid, new.updated_by), 'file.updated',
              jsonb_build_object('name', new.name, 'file_id', new.id));
    end if;
```

Nothing else in the function changes. The source file has no `revoke` line after it; add none. The two composite keys follow 0019: a child row cannot point at a parent of another project. Neither trigger on `hg_files` from earlier migrations changes (`hg_files_stamp_trg`, `hg_files_log_event_trg`, `hg_files_analyse_trg`).

- [ ] **Step 2: Apply it** with MCP `apply_migration`, then `execute_sql`: `select (select count(*) from information_schema.columns where table_name = 'hg_files' and column_name = 'comment_id') as col, (select count(*) from pg_trigger where tgname = 'hg_files_comment_trg') as trg` returns 1 and 1.

- [ ] **Step 3: `README.md`**, one line at the end of "Files":

```markdown
- 0022_hg_chat_pictures: comment_id on hg_files (a picture in a chat message: composite foreign key to hg_comments, cascade on delete, indexed, never with a repo_path) and unique (id, project_id) on hg_comments; the trigger hg_files_comment_trg keeps a picture on the card of its message and freezes comment_id; hg_log_event logs no file event for a picture.
```

- [ ] **Step 4: Smoke scenario 20.** `const TOTAL = 20`, and after the last scenario, in the same shape, `scenario = '20 chat pictures'`. No object is uploaded: the rows are enough for the triggers, as in scenario 11 step g.
  - Setup: insert `item20` (`status: 'waiting'`, `waiting_on: heimir.user_id`, title `'smoke 20'`, `created_by: me`) and `other20` (the same with title `'smoke 20 other'`), push both ids to `extraItems`. Insert a card message `c20` on `item20` with `body: ''` (an empty body must be accepted) and a card message `o20` on `other20` with `body: 'x'`, both with `user_id: me`, selecting `id`. A helper `pic20 = (extra) => ({ project_id: projectId, item_id: item20.id, name: 'skjaskot.png', storage_path: projectId + '/' + item20.id + '/' + crypto.randomUUID() + '_skjaskot.png', size: 3, mime: 'image/png', uploaded_by: me, ...extra })`, and a reader `events20` of `kind, data` on `hg_events` for `item20`.
  - a: insert `pic20({ comment_id: c20.id })` selecting `id, comment_id, item_id`: `comment_id === c20.id`, and `events20()` holds no `file.added` and exactly one `comment.added`.
  - b: insert `pic20()` (a plain file) selecting `id`: `events20()` holds exactly one `file.added`, whose `data.file_id` is that id.
  - c: insert `pic20({ comment_id: o20.id })`: an error whose message includes `comment_id is not a message on this card`.
  - d: insert `pic20({ comment_id: crypto.randomUUID() })`: an error whose message includes `comment_id is not a message of this project`.
  - e: insert `pic20({ comment_id: c20.id, repo_path: 'docs/x.png' })`: an error whose message includes `hg_files_comment_check`.
  - f: update the row of step a with `{ comment_id: null, item_id: other20.id }`, read it: `comment_id === c20.id` and `item_id === item20.id`. Update the row of step b with `{ comment_id: c20.id }`, read it: `comment_id === null`.
  - g: update the row of step a with a new `storage_path` (the same form, a new uuid): `events20()` holds no `file.updated`.
  - h: delete `c20` (`.delete().eq('id', c20.id).select('id')` returns one row): the row of step a is gone (a select by its id returns no rows) and the row of step b is still there.

- [ ] **Step 5: Run.** `npm run smoke:hg`. Expected last line: `ok 20/20`.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): migration 0022, a file row can be a picture of a chat message"` after `git add` of the three files.

Verification set: `npm run smoke:hg`. Nothing else.

---

### Task 2: The help line

**Files:**
- Modify: `src/vinnubord/components/panel/ActionThread.tsx`, `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

**Interfaces:**
- Produces: the class `.hg-ar-help` and the keys `vinnubord.panel.act.threadHelp` and `threadHelpNote`.

- [ ] **Step 1: `ActionThread.tsx`.** Directly after the closing tag of `<div className="hg-ar-btns">`, before the line that draws `threadAsked`:

```tsx
          <p className="hg-ar-help">{act(canAsk ? 'threadHelp' : 'threadHelpNote')}</p>
```

  It stands on every open action, also while a question waits: the `threadAsked` line then follows it.

- [ ] **Step 2: `vinnubord.css`.** The rule `.hg-ar-asked { ... }` gets a second selector and nothing else changes in it:

```css
.hg-ar-asked, .hg-ar-help { margin: var(--hg-ar-answer-gap) 0 0; color: var(--hg-ink-3); font-size: var(--hg-pn-small-size); }
```

- [ ] **Step 3: Strings**, in `vinnubord.panel.act`:

| Key | English | Icelandic |
| --- | --- | --- |
| `threadHelp` | `A question goes to Claude, who answers here, and the action waits on him meanwhile. A note is kept with the action and nobody answers it.` | `Spurning fer til Claude sem svarar hér, og handtakið bíður hans á meðan. Athugasemd geymist með handtakinu og enginn svarar henni.` |
| `threadHelpNote` | `A note is kept with the action and nobody answers it.` | `Athugasemd geymist með handtakinu og enginn svarar henni.` |

- [ ] **Step 4: Run.** `npm run build`. Green.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): one line that tells Spyrja Claude from Vista athugasemd"` after `git add` of the four files.

Verification set: `npm run build`. The browser walk is Task 12. Nothing else.

---

### Task 3: The rules

**Files:**
- Modify: `src/vinnubord/lib/types.ts`, `src/vinnubord/lib/files.ts`, `files.test.ts`, `recent.test.ts`
- Create: `src/vinnubord/lib/pictures.ts`, `pictures.test.ts`

**Interfaces:**
- Produces, in `lib/types.ts`: `FileRow` gains `comment_id: string | null` after `note`, with the comment `// The chat message a picture belongs to (0022); null on a document.`
- Produces, from `lib/files.ts`:

```ts
// A file row with comment_id is a picture in a chat message, never a document (0022).
// A row without the key (a literal in a test, a row read before the column) is a document.
export function isPicture(file: { comment_id?: string | null }): boolean
// The rows that are documents, in the order given.
export function documentFiles<F extends { comment_id?: string | null }>(files: F[]): F[]
// The pictures of each message by comment id, each list in the order of sortFiles.
// Documents are left out, and a message without a picture has no entry.
export function picturesByComment(files: FileRow[]): Map<string, FileRow[]>
```

- Produces, from `lib/pictures.ts`:

```ts
export const PICTURE_MAX = 4
export const PICTURE_MAX_BYTES = 10485760
export const PICTURE_REFUSED = 'Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.'
export const PICTURE_TOO_MANY = 'Mest 4 myndir í einum skilaboðum.'
// The accept list of the file chooser.
export const PICTURE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
// How long a signed thumbnail url is used before it is asked again. Urls are signed for an hour.
export const PICTURE_URL_REUSE_MS = 45 * 60 * 1000

export type PictureExt = 'png' | 'jpg' | 'webp' | 'gif'
export type PictureFile = { name: string; type: string; size: number }

// By the mime type when the file has one, else by the extension of its name. null: not a picture we take.
export function pictureExt(file: Pick<PictureFile, 'name' | 'type'>): PictureExt | null
// ok for one of the four types, more than 0 and at most PICTURE_MAX_BYTES bytes; every refusal reads PICTURE_REFUSED.
export function checkPicture(file: PictureFile): UploadCheck
// The name the picture is stored under. A pasted file with no name, or with the name browsers give a
// clipboard bitmap (image.<ext>), and any file whose name is longer than MAX_NAME_LENGTH, is called
// skjaskot-YYYY-MM-DD-HHMM.<ext> from the local time of now; when that name is in taken, -2, -3 and
// so on go before the extension. Every other file keeps its own name unchanged.
export function pictureName(file: Pick<PictureFile, 'name' | 'type'>, pasted: boolean, now: Date, taken: string[]): string
// Which of the offered files join the waiting ones, under which names. Walks offered in order: a file
// checkPicture refuses is skipped (error PICTURE_REFUSED), and the walk stops with PICTURE_TOO_MANY at
// the first file that would be number PICTURE_MAX + 1. error is the last refusal, null when all were taken.
export function takePictures(
  waiting: string[], // names of the pictures already waiting
  offered: PictureFile[],
  pasted: boolean,
  now: Date,
): { taken: { index: number; name: string }[]; error: string | null }
// What a paste hands to the picture tray: the image files, and nothing when the clipboard also
// carries text (Word and Excel put a picture of the text beside it).
export function pasteTakes<F extends { type: string }>(text: string, files: F[]): F[]
// The paths whose signed url must be asked: not in have, or asked more than PICTURE_URL_REUSE_MS
// before now. In the order given, each path once.
export function urlsToAsk(paths: string[], have: ReadonlyMap<string, { at: number }>, now: number): string[]
```

  `UploadCheck` and `MAX_NAME_LENGTH` come from `lib/upload.ts`. `pictures.ts` starts with the comment `// Pictures in chat (spec 2026-12-08, 5.7): what is taken, under which name, and when a thumbnail url is asked again.`

- [ ] **Step 1: The factories.** In `files.test.ts` the `row` factory and in `recent.test.ts` the `file` factory gain `comment_id: null` after `note: null` (both build a whole `FileRow`).

- [ ] **Step 2: The failing tests.**

  `files.test.ts`, three new `describe` blocks:
  - `isPicture` "a row with comment_id is a picture, one without is a document": `isPicture(row({ comment_id: 'c1' }))` is true, `isPicture(row({}))` is false, `isPicture({})` is false, `isPicture({ comment_id: '' })` is false.
  - `documentFiles` "drops the pictures and keeps the order": for `[row({ id: 'a' }), row({ id: 'b', comment_id: 'c1' }), row({ id: 'c' })]` the ids are `['a', 'c']`.
  - `picturesByComment` "groups by message, oldest first, without documents": rows `p2` (`comment_id: 'c1'`, `created_at: '2026-12-08T10:02:00Z'`), `p1` (`'c1'`, `'2026-12-08T10:01:00Z'`), `p3` (`'c2'`) and a document `d`: the map has size 2, `get('c1')` has the ids `['p1', 'p2']`, `get('c2')` the ids `['p3']`.

  `pictures.test.ts` (import `describe`, `expect`, `it` from `vitest`; `png = (over = {}) => ({ name: 'a.png', type: 'image/png', size: 1000, ...over })`; `NOW = new Date(2026, 11, 8, 14, 32)`):
  - `pictureExt` "the four types by mime": `image/png` gives `'png'`, `image/jpeg` `'jpg'`, `image/webp` `'webp'`, `image/gif` `'gif'`.
  - `pictureExt` "a file with no type is read by its extension": `{ name: 'a.PNG', type: '' }` gives `'png'`, `{ name: 'a.jpeg', type: '' }` gives `'jpg'`, `{ name: 'noext', type: '' }` gives null.
  - `pictureExt` "the type wins when there is one": `{ name: 'a.png', type: 'application/pdf' }` gives null.
  - `checkPicture` "a picture of exactly 10 MB is taken": `checkPicture(png({ size: 10485760 }))` equals `{ ok: true }`.
  - `checkPicture` "a picture over 10 MB is refused": `png({ size: 10485761 })` gives `{ ok: false, reason: 'Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.' }`. The same for `png({ size: 0 })`.
  - `checkPicture` "another type is refused": the same result for `{ name: 'a.pdf', type: 'application/pdf', size: 10 }`, `{ name: 'a.svg', type: 'image/svg+xml', size: 10 }` and `{ name: 'a.heic', type: 'image/heic', size: 10 }`.
  - `pictureName` "a pasted bitmap is named by day and clock": `pictureName({ name: 'image.png', type: 'image/png' }, true, NOW, [])` is `'skjaskot-2026-12-08-1432.png'`; `pictureName({ name: '', type: 'image/jpeg' }, true, new Date(2026, 0, 5, 9, 7), [])` is `'skjaskot-2026-01-05-0907.jpg'`.
  - `pictureName` "a second one in the same minute gets a number": with `taken` `['skjaskot-2026-12-08-1432.png']` the result is `'skjaskot-2026-12-08-1432-2.png'`; with that one in `taken` too, `'skjaskot-2026-12-08-1432-3.png'`.
  - `pictureName` "a pasted file with a name of its own keeps it": `{ name: 'Teikning af eldhúsi.jpg', type: 'image/jpeg' }` pasted gives the same name.
  - `pictureName` "a chosen file keeps its name": `{ name: 'image.png', type: 'image/png' }` with `pasted` false gives `'image.png'`, also when `taken` holds `'image.png'`.
  - `pictureName` "a name over 180 characters is replaced": `{ name: 'x'.repeat(181) + '.png', type: 'image/png' }` with `pasted` false gives `'skjaskot-2026-12-08-1432.png'`.
  - `takePictures` "a good picture is taken under its name": `takePictures([], [png()], false, NOW)` equals `{ taken: [{ index: 0, name: 'a.png' }], error: null }`.
  - `takePictures` "the fifth picture is refused": `takePictures(['1', '2', '3'], [png({ name: 'x.png' }), png({ name: 'y.png' })], false, NOW)` equals `{ taken: [{ index: 0, name: 'x.png' }], error: 'Mest 4 myndir í einum skilaboðum.' }`.
  - `takePictures` "a refused file takes no place": `takePictures(['1', '2', '3'], [{ name: 'a.pdf', type: 'application/pdf', size: 10 }, png()], false, NOW)` equals `{ taken: [{ index: 1, name: 'a.png' }], error: 'Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.' }`.
  - `takePictures` "two bitmaps pasted at once get two names": two `{ name: 'image.png', type: 'image/png', size: 10 }` pasted give the names `'skjaskot-2026-12-08-1432.png'` and `'skjaskot-2026-12-08-1432-2.png'`.
  - `pasteTakes` "a paste with only a picture takes it": `pasteTakes('', [png()])` has length 1.
  - `pasteTakes` "a paste that carries text is a text paste": `pasteTakes('Halló', [png()])` equals `[]`; `pasteTakes('  ', [png()])` has length 1.
  - `pasteTakes` "a pasted file that is no image is left to the browser": `pasteTakes('', [{ type: 'application/pdf' }])` equals `[]`, and an `image/bmp` file is returned (the tray then refuses it with the error).
  - `urlsToAsk` "a path never asked is asked, once": `urlsToAsk(['a', 'b', 'a'], new Map(), 0)` equals `['a', 'b']`.
  - `urlsToAsk` "a url older than the reuse time is asked again": with `have` holding `a` at 1000, `urlsToAsk(['a'], have, 1000 + PICTURE_URL_REUSE_MS)` equals `[]` and with one more millisecond `['a']`.

- [ ] **Step 3: Run to see them fail.** `npx vitest run src/vinnubord/lib/files.test.ts src/vinnubord/lib/pictures.test.ts`.

- [ ] **Step 4: Implement** `types.ts`, the three functions in `files.ts` and `pictures.ts` to the signatures and tests. The header comment of `files.ts` gains the line `// A row with comment_id is a picture in a chat message: documentFiles is what every list and count of files reads.`

- [ ] **Step 5: Run.** The command of Step 3, then `npm run build`. Both green.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): rules for pictures in chat"` after `git add` of the six files.

Verification set: the two commands of Step 5. Nothing else.

---

### Task 4: Not a document, on the web

**Files:**
- Modify: `src/vinnubord/lib/panel.ts`, `panel.test.ts`, `recent.ts`, `recent.test.ts`, `search.ts`, `search.test.ts`
- Modify: `src/vinnubord/components/ItemPanel.tsx`

**Interfaces:**
- Consumes: `documentFiles` from `lib/files.ts` (Task 3).
- Produces: no signature changes. `fileCountsByItem`, `lastChangeByItem` and `searchIndex` read documents only, and the Skjöl tab gets documents only.

The five places of the design and where each is closed: the Skjöl tab (`ItemPanel`, the `files` it hands to `FilesTab`), the count on the tab and the card's file chip (`fileCountsByItem`, read by `ItemPanel` and `Board`), the search index (`searchIndex`), the last movement clock (`lastChangeByItem`). The unread kind "+1 skjal" is closed by the trigger of Task 1. `BoardPage` looks a reader file up by an id that only the Skjöl tab gives it and needs no change.

- [ ] **Step 1: The failing tests.**
  - `panel.test.ts`, in `describe('fileCountsByItem')`, "a picture in a message is not counted": `fileCountsByItem([file('f1', 'a'), { id: 'f2', item_id: 'a', comment_id: 'c1' } as FileRow, { id: 'f3', item_id: 'b', comment_id: 'c2' } as FileRow], [])` has `get('a') === 1` and `has('b') === false`.
  - `recent.test.ts`, in the `describe` of `lastChangeByItem`, "a picture in a message moves no clock of its own": with `items: [item()]` and `files: [file({ created_at: LATE, comment_id: 'c1' })]` over `none`, the stamp of `i1` is `at('2026-11-02T00:00:00Z')`; with `comments: [comment({ created_at: LATE })]` added it is `at(LATE)`.
  - `search.test.ts`, in `describe('searchIndex')`, "a picture in a message is not searched": `searchIndex({ ...base, ...rows, files: [{ item_id: 'i1', name: 'skjaskot-2026-12-08-1432.png', note: null, comment_id: 'c1' }] } as never).get('i1')` does not contain `'skjaskot'`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/panel.test.ts src/vinnubord/lib/recent.test.ts src/vinnubord/lib/search.test.ts`.

- [ ] **Step 3: The four changes.** Each file imports `documentFiles` from `./files` (`ItemPanel` from `../lib/files`).
  - `panel.ts`, `fileCountsByItem`: `for (const f of documentFiles(files)) ...`. Its comment becomes `// Documents plus plans with a path per item, for the card badge and the tab count. A picture in a chat message is no document. Items with zero are absent from the map.`
  - `recent.ts`, `lastChangeByItem`: `for (const f of documentFiles(data.files)) bump(f.item_id, f.created_at, f.updated_at)`. In the comment above the function, `files (a replace too)` becomes `documents (a replace too; a picture in a message is moved by its message)`.
  - `search.ts`, `searchIndex`: `for (const f of documentFiles(data.files)) push(attached, f.item_id, f.name, f.note)`.
  - `ItemPanel.tsx`: `const files = documentFiles(data.files.filter((f) => f.item_id === item.id))`.

- [ ] **Step 4: Run.** The command of Step 2, then `npm run build`. Both green.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): a picture in chat is no document on the web"` after `git add` of the seven files.

Verification set: the two commands of Step 4. Nothing else.

---

### Task 5: Not a document, in the CLI

**Files:**
- Create: `cli/lib/files.mjs`
- Modify: `cli/lib/mirror.mjs`, `mirror.test.mjs`, `cli/lib/write.mjs`, `write.test.mjs`, `cli/lib/parity.test.mjs`

**Interfaces:**
- Produces: `isPicture(file)` and `documentFiles(files)` from `cli/lib/files.mjs`, the copies of the two functions of `src/vinnubord/lib/files.ts`. J6 adds `picturesByComment` to the same file.

There are two places in the CLI that list or count the files of a card, found with `grep -n "files" cli/lib/*.mjs cli/huginn.mjs`: `fileTargets` in `mirror.mjs` (it feeds the `## Skrár` list of `item.md` and every copy and pointer `sync` writes) and `estimateCardHeight` in `write.mjs` (the file chip of a card it places). `loadBoard`, `pull --json` and `filterSince` in `format.mjs` hand on raw rows and do not change: J6 reads the pictures from them. `file get` and `file set` look a row up by id and work on a picture as on any file.

- [ ] **Step 1: The failing tests.**
  - `parity.test.mjs`, a new `describe('file rules parity with the web')` with `import * as webFiles from '../../src/vinnubord/lib/files.ts'` and `import * as cliFiles from './files.mjs'`: for `rows = [{ id: 'a', comment_id: null }, { id: 'b', comment_id: 'c1' }, { id: 'c' }, { id: 'd', comment_id: '' }]`, `cliFiles.documentFiles(rows)` equals `webFiles.documentFiles(rows)` and its ids are `['a', 'c', 'd']`, and `cliFiles.isPicture(r) === webFiles.isPicture(r)` for every row.
  - `mirror.test.mjs`, in `describe('planMirror')`, "a picture in a message is neither listed nor copied": `data = fullBoard()` with `file('f9000000-0009', ITEM_ID, 'skjaskot-2026-12-08-1432.png', 2048, { comment_id: 'k1000000-0001' })` pushed to `data.files`; `planMirror(data, new Map(), { now: NOW })` has the same five paths and actions as the first test of the block, and the content of its `item.md` entry does not include `skjaskot`. A second assertion: with `data.files` holding only that picture, the `item.md` content does not include `## Skrár`.
  - `write.test.mjs`, in `describe('estimateCardHeight')`, "a picture in a message adds no file chip": with `base = estimateCardHeight({ id: 'x', title: TITLE, tags: [] })`, `estimateCardHeight({ id: 'x', title: TITLE, tags: [] }, { files: [{ item_id: 'x', comment_id: 'c1' }] })` equals `base`, and with `{ files: [{ item_id: 'x' }] }` it is greater than `base`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/parity.test.mjs cli/lib/mirror.test.mjs cli/lib/write.test.mjs`.

- [ ] **Step 3: `cli/lib/files.mjs`**, verbatim:

```js
// Copy of the document rule in src/vinnubord/lib/files.ts, kept equal by
// parity.test.mjs. A file row with comment_id is a picture in a chat message
// (0022), never a document: it is not listed, not counted and not mirrored.

export function isPicture(file) {
  return Boolean(file.comment_id)
}

export function documentFiles(files) {
  return files.filter((f) => !isPicture(f))
}
```

- [ ] **Step 4: The two call sites.** Both files import `documentFiles` from `./files.mjs`.
  - `mirror.mjs`, `fileTargets`: the loop reads `for (const file of documentFiles(files).filter((f) => f.item_id === item.id).sort(byCreated))`. Add to the comment above it: `A picture in a chat message (comment_id) is no file of the item here: never listed, never copied.`
  - `write.mjs`, `estimateCardHeight`: `const fileCount = item.fileCount ?? documentFiles(mine(board.files)).length`.

- [ ] **Step 5: Run.** The command of Step 2. Green.

- [ ] **Step 6: Commit.** `git commit -m "feat(vinnubord): the mirror and the CLI skip pictures in chat"` after `git add` of the six files.

Verification set: the command of Step 5. Nothing else.

---

### Task 6: The writes

**Files:**
- Modify: `src/vinnubord/lib/api.ts`, `src/vinnubord/lib/localWrites.ts`, `localWrites.test.ts`

**Interfaces:**
- Consumes: `announce` and `LocalRow` (J2); `PICTURE_MAX`, `PICTURE_TOO_MANY` and `checkPicture` from `lib/pictures.ts`; `storageSafeName` from `lib/upload.ts`.
- Produces, from `lib/api.ts`: `type PictureInput = { file: Blob; name: string }`; the class `PicturesLost` with `lost: number[]`; `addComment` and `addActionComment` take an optional `pictures?: PictureInput[]` and still return `Promise<void>`; `fileUrls(storagePaths: string[]): Promise<Map<string, string>>`.
- Produces, from `lib/localWrites.ts`: `LocalRow` gains `| { list: 'files'; row: FileRow }` and `WriteBoard` becomes `Pick<BoardData, 'items' | 'actions' | 'comments' | 'questions' | 'files'>`.

**A picture shows in its bubble at once because of this task:** the message row and its file rows go into one `announce` call, and `useBoardData` lays both into the board (J2). Nothing in `useBoardData` changes.

- [ ] **Step 1: The failing test**, in `localWrites.test.ts`. The board literal of the file gains `files: []`. New test "a message and its picture are laid in together": with a comment row `c9` (an id the board does not hold) and a file row `p9` with `comment_id: 'c9'`, `applyRows(board, [{ list: 'comments', row: c9 }, { list: 'files', row: p9 }])` has `comments` one longer, `files` equal to `[p9]`, `picturesByComment(result.files).get('c9')` equal to `[p9]`, and `result.items === board.items`.

- [ ] **Step 2: Run to see it fail.** `npx vitest run src/vinnubord/lib/localWrites.test.ts`.

- [ ] **Step 3: `localWrites.ts`.** The two type changes above. `applyRows` reads the list by the row's `list` key; if J2 wrote it with a case per list, add the case for `files`.

- [ ] **Step 4: `api.ts`, the message write.** Above `addComment`, verbatim:

```ts
export type PictureInput = { file: Blob; name: string }

// The message was written but one or more of its pictures were not. The message stands
// without them; lost holds their positions in the pictures that were given.
export class PicturesLost extends Error {
  readonly lost: number[]
  constructor(lost: number[], names: string[]) {
    super(`Skilaboðin voru send en ekki tókst að vista ${names.join(', ')}.`)
    this.name = 'PicturesLost'
    this.lost = lost
  }
}

type MessageRow = {
  project_id: string
  item_id: string | null
  module_id: string | null
  action_id?: string
  asks?: boolean
  body: string
  user_id: string
}

// One chat message with its pictures (0022). The order is fixed by the design: the
// pictures go to storage, then the message is written, then one hg_files row per picture
// that points at it. Whatever fails after a picture reached storage takes that picture
// out of storage again. The message and the rows that went in are announced in one call,
// so the bubble shows with its pictures.
async function writeMessage(row: MessageRow, pictures: PictureInput[], failText: string): Promise<void> {
  if (pictures.length > 0 && !row.item_id) fail('Mynd getur aðeins fylgt skilaboðum á spjaldi.', null)
  if (pictures.length > PICTURE_MAX) throw new Error(PICTURE_TOO_MANY)
  for (const p of pictures) {
    const check = checkPicture({ name: p.name, type: p.file.type, size: p.file.size })
    if (!check.ok) throw new Error(check.reason)
  }

  const bucket = supabase.storage.from(FILES_BUCKET)
  const paths: string[] = []
  for (const p of pictures) {
    const path = `${row.project_id}/${row.item_id}/${crypto.randomUUID()}_${storageSafeName(p.name)}`
    const { error } = await bucket.upload(path, p.file, { contentType: p.file.type || undefined, upsert: false })
    if (error) {
      if (paths.length) await bucket.remove(paths)
      fail('Gat ekki hlaðið myndinni upp.', error)
    }
    paths.push(path)
  }

  const { data: comment, error } = await supabase.from('hg_comments').insert(row).select('*').single()
  if (error || !comment) {
    if (paths.length) await bucket.remove(paths)
    fail(failText, error)
  }

  const rows: LocalRow[] = [{ list: 'comments', row: comment as Comment }]
  const lost: number[] = []
  for (const [i, p] of pictures.entries()) {
    const { data: file, error: fileError } = await supabase
      .from('hg_files')
      .insert({
        project_id: row.project_id,
        item_id: row.item_id,
        comment_id: (comment as Comment).id,
        name: p.name,
        storage_path: paths[i],
        size: p.file.size,
        mime: p.file.type || null,
        uploaded_by: row.user_id,
      })
      .select('*')
      .single()
    if (fileError || !file) {
      console.error(fileError)
      await bucket.remove([paths[i]])
      lost.push(i)
    } else {
      rows.push({ list: 'files', row: file as FileRow })
    }
  }
  announce(rows)
  if (lost.length) throw new PicturesLost(lost, lost.map((i) => pictures[i].name))
}
```

- [ ] **Step 5: `addComment` and `addActionComment`** each gain `pictures?: PictureInput[]` in their input, keep their first lines (the guard of `addComment`, `currentUserId`), and replace their own insert and `announce` (as J2 left them) with one call:

```ts
  await writeMessage(
    { project_id: input.projectId, item_id: input.itemId ?? null, module_id: input.moduleId ?? null, body: input.body, user_id: userId },
    input.pictures ?? [],
    'Gat ekki vistað athugasemdina.',
  )
```

  and for `addActionComment` the row `{ project_id: input.projectId, item_id: input.itemId, module_id: null, action_id: input.actionId, asks: input.asks, body: input.body, user_id: userId }` with the text `'Gat ekki vistað skilaboðin.'`. The comment above `addActionComment` stays.

- [ ] **Step 6: `fileUrls`**, after `fileUrl`, verbatim:

```ts
// Signed urls for the thumbnails of chat pictures, one request for all of them. A path
// the server would not sign is left out of the map.
export async function fileUrls(storagePaths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (storagePaths.length === 0) return urls
  const { data, error } = await supabase.storage.from(FILES_BUCKET).createSignedUrls(storagePaths, SIGNED_URL_SECONDS)
  if (error || !data) fail('Gat ekki sótt myndirnar.', error)
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) urls.set(entry.path, entry.signedUrl)
  }
  return urls
}
```

- [ ] **Step 7: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 8: Commit.** `git commit -am "feat(vinnubord): a chat message is written with its pictures"`.

Verification set: the two commands of Step 7. The failure branches are walked in Task 12. Nothing else.

---

### Task 7: The tray and the picture button

**Files:**
- Create: `src/vinnubord/hooks/useComposePictures.ts`, `src/vinnubord/components/panel/ComposePictures.tsx`
- Modify: `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

**Interfaces:**
- Consumes: `takePictures`, `pasteTakes`, `PICTURE_ACCEPT` (Task 3); `PictureInput`, `PicturesLost` (Task 6).
- Produces, from `hooks/useComposePictures.ts`:

```ts
// url is an object url of the file, for the thumbnail above the field.
export type WaitingPicture = { id: string; file: File; name: string; url: string }

// The pictures that wait in one chat field, and one send with them. It takes the place of
// useAsyncAction in a chat field: busy and error are its own.
export function useComposePictures(): {
  waiting: WaitingPicture[]
  busy: boolean
  error: string | null // a refused picture or a failed send
  add: (files: File[], pasted: boolean) => void
  remove: (id: string) => void
  onPaste: (e: ClipboardEvent<HTMLTextAreaElement>) => void // the React type
  send: (write: (pictures: PictureInput[]) => Promise<void>) => Promise<'sent' | 'partly' | 'failed'>
}
```

- From `components/panel/ComposePictures.tsx`: `PictureTray` and `PictureButton`, below.

- [ ] **Step 1: The hook.** Rules, each one line of behaviour:
  - `add` runs `takePictures(names of waiting, the offered files as { name, type, size }, pasted, new Date())` against the list as it is now (a ref mirrors the state, so two adds in one tick both count), appends one `WaitingPicture` per taken entry (`id` from `crypto.randomUUID()`, `url` from `URL.createObjectURL`) and sets `error` to the result's error.
  - `remove` drops the entry, revokes its object url and clears `error`.
  - `onPaste`: `const files = pasteTakes(e.clipboardData.getData('text/plain'), Array.from(e.clipboardData.files))`; with none it returns and the browser pastes as usual; else `e.preventDefault()` and `add(files, true)`.
  - `send` returns `'failed'` at once while busy. It takes the waiting list as it is, sets `busy`, clears `error` and awaits `write` with `{ file, name }` of each. On success every sent picture leaves the list and it returns `'sent'`. On a `PicturesLost` the pictures whose position is not in `lost` leave the list, `error` is the message and it returns `'partly'`. On any other error nothing leaves, `error` is the message (`String(e)` for a non Error) and it returns `'failed'`. Every error is logged with `console.error`. State is set only while mounted, as in `useAsyncAction`.
  - `add` and `remove` do nothing while busy.
  - Every object url is revoked when its picture leaves the list and when the component unmounts.

- [ ] **Step 2: `ComposePictures.tsx`**, verbatim:

```tsx
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { WaitingPicture } from '../../hooks/useComposePictures'
import { PICTURE_ACCEPT } from '../../lib/pictures'

type TrayProps = { waiting: WaitingPicture[]; busy: boolean; onRemove: (id: string) => void }

// The pictures that wait for the send, above a chat field: one thumbnail each, with a
// button that takes it away. Nothing is drawn when none wait.
export function PictureTray({ waiting, busy, onRemove }: TrayProps) {
  const { t } = useTranslation()
  if (waiting.length === 0) return null
  return (
    <ul className="hg-pic-tray">
      {waiting.map((p) => (
        <li key={p.id} className="hg-pic-wait">
          <img src={p.url} alt={p.name} />
          <button
            type="button"
            className="hg-pic-remove"
            disabled={busy}
            aria-label={t('vinnubord.chat.pictureRemove', { name: p.name })}
            title={t('vinnubord.chat.pictureRemove', { name: p.name })}
            onClick={() => onRemove(p.id)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  )
}

type ButtonProps = { busy: boolean; onPick: (files: File[]) => void }

// The small picture button beside a chat field, the way in on a phone. Its hidden input
// takes PNG, JPEG, WebP and GIF, several at once; the rules refuse the rest.
export function PictureButton({ busy, onPick }: ButtonProps) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className="hg-pic-btn"
        disabled={busy}
        aria-label={t('vinnubord.chat.pictureAdd')}
        title={t('vinnubord.chat.pictureAdd')}
        onClick={() => input.current?.click()}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <circle cx="5.6" cy="6.4" r="1.1" />
          <path d="M2.5 11.5l3.4-3.3 2.4 2.2 2.2-2 3 2.9" />
        </svg>
      </button>
      <input
        ref={input}
        type="file"
        accept={PICTURE_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          onPick(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
    </>
  )
}
```

- [ ] **Step 3: `vinnubord.css`, tokens.** At the end of the Chat block on `:root`, after `--hg-pn-tab-dot-glow: 8px;`:

```css
  /* Pictures in chat: a thumbnail in a bubble, a picture that waits above a field */
  --hg-msg-pic-w: 132px;
  --hg-msg-pic-h: 96px;
  --hg-msg-pic-gap: 6px;
  --hg-msg-pic-radius: 10px;
  --hg-pic-wait-size: 72px;
  --hg-pic-wait-gap: 8px;
  --hg-pic-remove-dot: 22px;
  --hg-pic-remove-pad: 5px;
  --hg-pic-remove-inset: 3px;
  --hg-pic-remove-bg: rgba(15, 20, 28, 0.82);
  --hg-pic-btn-icon: 20px;
```

- [ ] **Step 4: `vinnubord.css`, rules.** Directly after the rule `.hg-compose .hg-pn-error { ... }`:

```css
/* Pictures that wait for the send, above the field of a card's chat and of an action's
   thread, and the picture button beside the field. No border, stripe or bar. The remove
   button is a whole touch target whose visible dot sits in the corner of the thumbnail. */
.hg-pic-tray { list-style: none; display: flex; flex-wrap: wrap; gap: var(--hg-pic-wait-gap); margin: 0 0 var(--hg-pic-wait-gap); padding: 0; }
.hg-pic-wait {
  position: relative; flex: none; width: var(--hg-pic-wait-size); height: var(--hg-pic-wait-size); overflow: hidden;
  border-radius: var(--hg-msg-pic-radius); background: var(--hg-chip-bg);
}
.hg-pic-wait img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hg-pic-remove {
  position: absolute; top: 0; right: 0; width: var(--hg-touch); height: var(--hg-touch); display: grid; place-items: start end;
  padding: var(--hg-pic-remove-inset); border: none; background: none; color: var(--hg-ink); cursor: pointer;
}
.hg-pic-remove svg {
  box-sizing: border-box; width: var(--hg-pic-remove-dot); height: var(--hg-pic-remove-dot); padding: var(--hg-pic-remove-pad);
  border-radius: 50%; background: var(--hg-pic-remove-bg); fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round;
}
.hg-pic-remove:focus-visible { outline: none; }
.hg-pic-remove:hover svg, .hg-pic-remove:focus-visible svg { background: var(--hg-ink); color: var(--hg-board); }
.hg-pic-remove:disabled { opacity: var(--hg-btn-disabled); cursor: default; }
.hg-pic-btn {
  flex: none; width: var(--hg-touch); height: var(--hg-touch); display: grid; place-items: center; padding: 0; border: none;
  border-radius: var(--hg-radius-chip); background: none; color: var(--hg-ink-3); cursor: pointer;
}
.hg-pic-btn:hover, .hg-pic-btn:focus-visible { color: var(--hg-ink); background: var(--hg-control-hover); outline: none; }
.hg-pic-btn:disabled { opacity: var(--hg-btn-disabled); cursor: default; }
.hg-pic-btn svg {
  width: var(--hg-pic-btn-icon); height: var(--hg-pic-btn-icon); fill: none; stroke: currentColor; stroke-width: 1.4;
  stroke-linecap: round; stroke-linejoin: round;
}
```

- [ ] **Step 5: Strings**, in `vinnubord.chat`:

| Key | English | Icelandic |
| --- | --- | --- |
| `pictureAdd` | `Add a picture` | `Bæta mynd við` |
| `pictureRemove` | `Remove {{name}}` | `Taka {{name}} burt` |

- [ ] **Step 6: Run.** `npm run build`. Green.

- [ ] **Step 7: Commit.** `git commit -m "feat(vinnubord): the picture tray and button of a chat field"` after `git add` of the five files.

Verification set: `npm run build`. The browser walk is Task 12. Nothing else.

---

### Task 8: The two chat fields

**Files:**
- Modify: `src/vinnubord/components/panel/ActionThread.tsx`, `CommentBox.tsx`
- Modify: `src/vinnubord/components/ItemPanel.tsx`

**Interfaces:**
- Consumes: `useComposePictures`, `PictureTray`, `PictureButton` (Task 7); `PictureInput` and the `pictures` input of the two writes (Task 6).
- Produces: `CommentBox` props `onSend: (body: string, pictures: PictureInput[]) => Promise<void>` and `pictures?: boolean` (the chat of a card takes pictures, a module comment does not). `ModulePanel` does not change: its `(body) => addComment(...)` still fits the type and it does not pass `pictures`.

- [ ] **Step 1: `ActionThread.tsx`.**

  a) `const compose = useComposePictures()` takes the place of `const { busy, error, run } = useAsyncAction()`, and the import of `useAsyncAction` goes. After `const body = draft.trim()`: `const canSend = body !== '' || compose.waiting.length > 0`.

  b) `send`, verbatim:

```ts
  const send = async (asks: boolean) => {
    if (!canSend || compose.busy) return
    const sent = body
    const outcome = await compose.send((pictures) =>
      addActionComment({ projectId: item.project_id, itemId: item.id, actionId: action.id, body: sent, asks, pictures }),
    )
    // 'partly': the message went in without a picture, which still waits above the field
    // with the error. The text was sent either way. Text typed meanwhile stays.
    if (outcome === 'failed') return
    setDraft((d) => (d.trim() === sent ? '' : d))
    revealOnRow.current = true
    reveal()
  }
```

  c) In the compose block: the error paragraph reads `compose.error`. `<PictureTray waiting={compose.waiting} busy={compose.busy} onRemove={compose.remove} />` goes between the error and the textarea. The textarea gets `disabled={compose.busy}` and `onPaste={compose.onPaste}`. Both send buttons get `disabled={compose.busy || !canSend}`. After the second button, inside `.hg-ar-btns`: `<span className="hg-ar-spacer" />` and `<PictureButton busy={compose.busy} onPick={(files) => compose.add(files, false)} />`. The help line of Task 2 and the `threadAsked` line stay under the buttons.

- [ ] **Step 2: `CommentBox.tsx`.** The props become:

```ts
type Props = {
  onSend: (body: string, pictures: PictureInput[]) => Promise<void>
  // Called after a send went through, the item panel uses it to show the chat.
  onSent?: () => void
  // The chat of a card takes pictures; a module comment does not.
  pictures?: boolean
}
```

  `const compose = useComposePictures()` takes the place of `useAsyncAction`, `const canSend = body !== '' || compose.waiting.length > 0`, and `send` becomes:

```ts
  const send = async () => {
    if (!canSend || compose.busy) return
    const sent = body
    const outcome = await compose.send((sending) => onSend(sent, sending))
    // 'partly' counts as sent: the text went in, the picture that did not still waits.
    if (outcome === 'failed') return
    setDraft((d) => (d.trim() === sent ? '' : d))
    onSent?.()
  }
```

  Markup: the error paragraph reads `compose.error`. Above `<div className="hg-compose-row">`: `{pictures && <PictureTray waiting={compose.waiting} busy={compose.busy} onRemove={compose.remove} />}`. First in the row, before the textarea: `{pictures && <PictureButton busy={compose.busy} onPick={(files) => compose.add(files, false)} />}`. The textarea gets `onPaste={pictures ? compose.onPaste : undefined}`. The send button gets `disabled={!canSend || compose.busy}`. Without `pictures` nothing can reach the tray, so a module comment behaves as today.

- [ ] **Step 3: `ItemPanel.tsx`.** The comment box becomes:

```tsx
        <CommentBox
          pictures
          onSend={(body, pictures) => addComment({ projectId: item.project_id, itemId: item.id, body, pictures })}
          onSent={() => {
            choose('chat')
            setSentAt(Date.now())
          }}
        />
```

- [ ] **Step 4: Run.** `npm run build`. Green.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): paste or choose a picture in a thread and in a card's chat"`.

Verification set: `npm run build`. The browser walk is Task 12. Nothing else.

---

### Task 9: The thumbnails

**Files:**
- Create: `src/vinnubord/hooks/usePictureUrls.ts`, `src/vinnubord/components/panel/MessagePictures.tsx`
- Modify: `src/vinnubord/vinnubord.css`

**Interfaces:**
- Consumes: `urlsToAsk` (Task 3); `fileUrls` (Task 6) and `fileUrl` from `lib/api.ts`.
- Produces: `usePictureUrls(paths: string[]): (path: string) => string | undefined` and the component `MessagePictures({ pictures: FileRow[]; alone: boolean })`, where `alone` says the message has no text.

How signed urls are kept, decided here: a thumbnail reads a signed url of the picture itself (the project has no image transforms), signed for an hour like every other file url. The urls live in one module level map for the life of the tab, so a render, a refetch or a reopened panel asks nothing; an entry is asked again 45 minutes after it was signed. A click never trusts the map: it asks a fresh url, the way the Skjöl tab opens a file.

- [ ] **Step 1: `usePictureUrls.ts`.** Rules:
  - Module level, outside the hook: `const cache = new Map<string, { url: string; at: number }>()`, `const asking = new Set<string>()`, a version counter and a set of listeners. The hook reads the counter with `useSyncExternalStore`, so every mounted user draws again when a batch lands.
  - After every render (an effect with no dependency list): `const need = urlsToAsk(paths, cache, Date.now()).filter((p) => !asking.has(p))`. With none, nothing happens. Else the paths go into `asking` and one `fileUrls(need)` is sent.
  - When it answers: every asked path gets a cache entry stamped `Date.now()`, with the url, or `''` for a path the server did not sign (so a missing object is not asked on every render). The paths leave `asking`, the counter goes up and the listeners are called.
  - When it fails: `console.error`, the paths leave `asking`, and nothing else: no counter change, so a failure never loops. The next render asks again.
  - The returned function gives `cache.get(path)?.url || undefined`.

- [ ] **Step 2: `MessagePictures.tsx`**, verbatim:

```tsx
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePictureUrls } from '../../hooks/usePictureUrls'
import { fileUrl } from '../../lib/api'
import type { FileRow } from '../../lib/types'

type Props = {
  pictures: FileRow[] // the pictures of one message, in order
  alone: boolean // the message has no text
}

// The pictures of one message, inside its bubble under the text. Each is a fixed box, so
// a picture that loads late moves nothing. A click opens the full picture in a new tab
// through a fresh signed url, the way the Skjöl tab opens a file. Nothing is drawn
// without pictures.
export function MessagePictures({ pictures, alone }: Props) {
  const { t } = useTranslation()
  const urlOf = usePictureUrls(pictures.map((p) => p.storage_path))
  const [error, setError] = useState<string | null>(null)
  // Signed urls of pictures whose new tab was blocked, shown as a link to tap.
  const [links, setLinks] = useState<Record<string, string>>({})
  const opening = useRef(new Set<string>())

  if (pictures.length === 0) return null

  const open = async (file: FileRow) => {
    setError(null)
    if (opening.current.has(file.id)) return
    opening.current.add(file.id)
    // The tab opens inside the tap so it is not blocked as a popup.
    const tab = window.open('', '_blank')
    try {
      const url = await fileUrl(file.storage_path)
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else {
        setLinks((l) => ({ ...l, [file.id]: url }))
      }
    } catch (e) {
      console.error(e)
      tab?.close()
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      opening.current.delete(file.id)
    }
  }

  return (
    <div className={`hg-msg-pics${alone ? ' hg-msg-pics-alone' : ''}`}>
      {pictures.map((p) => {
        const src = urlOf(p.storage_path)
        return (
          <button
            key={p.id}
            type="button"
            className="hg-msg-pic"
            aria-label={t('vinnubord.panel.files.open', { name: p.name })}
            title={p.name}
            onClick={() => void open(p)}
          >
            {src && <img src={src} alt="" loading="lazy" />}
          </button>
        )
      })}
      {error && (
        <p className="hg-pn-error" role="alert">
          {error}
        </p>
      )}
      {pictures
        .filter((p) => links[p.id])
        .map((p) => (
          <a key={p.id} className="hg-file-link" href={links[p.id]} target="_blank" rel="noopener noreferrer">
            {t('vinnubord.panel.files.openLink', { name: p.name })}
          </a>
        ))}
    </div>
  )
}
```

  It reuses the two keys of the Skjöl tab (`vinnubord.panel.files.open` and `openLink`); no new string.

- [ ] **Step 3: `vinnubord.css`.** Directly after the rule `.hg-msg-who { ... }`:

```css
/* Pictures of a message, inside its bubble under the text. Fixed boxes: a picture that
   loads late moves nothing, and two fit side by side in a bubble on a phone. */
.hg-msg-pics { display: flex; flex-wrap: wrap; gap: var(--hg-msg-pic-gap); margin-top: var(--hg-msg-pic-gap); white-space: normal; }
.hg-msg-pics-alone { margin-top: 0; }
.hg-msg-pic {
  flex: none; width: var(--hg-msg-pic-w); height: var(--hg-msg-pic-h); max-width: 100%; padding: 0; border: none; overflow: hidden;
  border-radius: var(--hg-msg-pic-radius); background: var(--hg-chip-bg); cursor: pointer;
}
.hg-msg-pic img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hg-msg-pic:focus-visible { outline: none; box-shadow: 0 0 0 var(--hg-sel-ring) var(--hg-sel-color); }
.hg-msg-pics .hg-pn-error, .hg-msg-pics .hg-file-link { flex-basis: 100%; margin: 0; }
```

- [ ] **Step 4: Run.** `npm run build`. Green.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): thumbnails of the pictures of a message"` after `git add` of the three files.

Verification set: `npm run build`. The browser walk is Task 12. Nothing else.

---

### Task 10: The two chats draw them

**Files:**
- Modify: `src/vinnubord/components/panel/ChatTab.tsx`, `ActionThread.tsx`, `ActionReader.tsx`
- Modify: `src/vinnubord/components/ItemPanel.tsx`, `MinePanel.tsx`

**Interfaces:**
- Consumes: `picturesByComment` (Task 3), `MessagePictures` (Task 9).
- Produces: a new prop `files: FileRow[]` (every file row of the board) on `ChatTab`, `ActionThread` and `ActionReader`. `lib/chat.ts` does not change: a row carries the comment id as `row.id`, and the component looks its pictures up.

- [ ] **Step 1: The bubble, the same in `ChatTab.tsx` and `ActionThread.tsx`.** Each component computes `const pics = useMemo(() => picturesByComment(files), [files])`. In the branch that draws a message row:

```tsx
        const mine = pics.get(row.id) ?? []
        const hasText = row.body.trim() !== ''
        // A message with neither text nor picture is not drawn: on another viewer's board
        // the message can arrive a moment before the rows of its pictures.
        if (!hasText && mine.length === 0) return null
```

  and the body of the bubble becomes:

```tsx
            <div className="hg-msg-body">
              {hasText && linkify(row.body)}
              <MessagePictures pictures={mine} alone={!hasText} />
            </div>
```

  Everything else of the bubble (the `hg-msg-who` line, the "Spurning" chip in the thread) stays.

- [ ] **Step 2: `ChatTab.tsx`, the bottom rule.** After `pics`: `const drawn = rows.reduce((n, r) => n + (r.type === 'message' ? (pics.get(r.id)?.length ?? 0) : 0), 0)`. The dependency list of the last effect (the one that keeps the body at the bottom when a message arrives) becomes `[rows.length, drawn]`, and its comment gains the sentence `A picture that arrives after its message grows a bubble, so it counts too.`

- [ ] **Step 3: The prop through.**
  - `ActionReader.tsx`: `files: FileRow[]` in `Props` with the comment `// every file row on the board; the pictures of the thread are picked in ActionThread`, taken in the signature and handed on: `<ActionThread ... files={files} />`.
  - `ItemPanel.tsx`: `files={data.files}` on `<ChatTab` and on `<ActionReader`. The local `files` of Task 4 (documents of the card, for the Skjöl tab) is another value and stays as it is.
  - `MinePanel.tsx`: `files={data.files}` on `<ActionReader`.

- [ ] **Step 4: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): a bubble shows the pictures of its message"`.

Verification set: the two commands of Step 4. The browser walk is Task 12. Nothing else.

---

### Task 11: A message with only a picture, outside the chat

**Files:**
- Modify: `src/vinnubord/components/ItemCard.tsx`, `src/vinnubord/components/panel/HistoryTab.tsx`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

Two places print the text of a message outside the chat, and a message with only a picture has none.

- [ ] **Step 1: `ItemCard.tsx`**, in `FreshLine`, the branch for `line.kind === 'comment'`: `<b>{line.short}:</b> {line.line || t('vinnubord.chat.picture')}`. An empty line can only be a message with a picture: the web refuses to send a message with neither, and the CLI refuses an empty `--body`.

- [ ] **Step 2: `HistoryTab.tsx`.** The paragraph of a comment is drawn only when it has text: `{entry.type === 'comment' && entry.comment.body.trim() !== '' && <p className="hg-hist-comment">{entry.comment.body}</p>}`. The line above it ("skrifaði í handtaki, ...") stays.

- [ ] **Step 3: Strings**, in `vinnubord.chat`:

| Key | English | Icelandic |
| --- | --- | --- |
| `picture` | `picture` | `mynd` |

- [ ] **Step 4: Run.** `npm run build`. Green.

- [ ] **Step 5: Commit.** `git commit -m "feat(vinnubord): a message with only a picture reads mynd on the card"` after `git add` of the four files.

Verification set: `npm run build`. Nothing else.

---

### Task 12: The walk and docs

**Files:**
- Modify: `CLAUDE.md`, `cli/README.md`
- Create: `docs/progress/NN-oskir-j5.md` (the next free number in `docs/progress/` at build time)

- [ ] **Step 1: Walk it** on the worktree's preview (`npm run build && npm run preview`, port 4173, or the port vite prints when another worktree holds it, signed in as the smoke user from `.env`) with the Playwright MCP browser, at 1440 by 900 and 390 by 844, on one scratch card: `node cli/huginn.mjs item create --project metta --title "Prófanir: mynd í spjalli J5" --status waiting --waiting-on C --json`, with one action: `node cli/huginn.mjs action add <id> --project metta --owner C --kind check --title "Prófun: mynd í þræði" --body "Prófun J5."`.

  A person cannot paste into that browser, so three snippets do it. Each is passed to the run code tool of the Playwright MCP (`browser_run_code_unsafe`), which calls it with `page`.

  Snippet A, a paste. The picture is drawn in the page, so nothing has to be on the clipboard of the machine, and the file carries the name a browser gives a pasted bitmap. `FIELD` is `.hg-ar-compose textarea` in a thread and `.hg-compose textarea` in a card's chat. For the Word case (item 7) add the line `dt.setData('text/plain', 'Texti úr Word')` before the dispatch.

```js
async (page) => {
  await page.locator(FIELD).evaluate(async (el) => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 400
    const g = c.getContext('2d')
    g.fillStyle = '#2f5f94'
    g.fillRect(0, 0, 640, 400)
    g.fillStyle = '#ffffff'
    g.font = '48px sans-serif'
    g.fillText('J5 ' + new Date().toISOString().slice(11, 19), 40, 220)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'image.png', { type: 'image/png' }))
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  })
}
```

  Snippet B, the picture button. The files go straight into the hidden input beside the field (`INPUT` is `.hg-ar-compose input[type=file]` or `.hg-compose input[type=file]`); a screenshot of the page is the picture.

```js
async (page) => {
  const shot = await page.screenshot()
  const png = (name) => ({ name, mimeType: 'image/png', buffer: shot })
  await page.locator(INPUT).setInputFiles([png('a.png'), png('b.png'), png('c.png'), png('d.png'), png('e.png')])
}
```

  For the refusals of item 6 the list is `[{ name: 'skjal.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') }]`, then `[{ name: 'stor.png', mimeType: 'image/png', buffer: Buffer.alloc(10485761) }]`.

  Snippet C, a write that fails. `PATTERN` is `'**/rest/v1/hg_files*'` for the row of a picture and `'**/storage/v1/object/hg-files/**'` for the upload. It is taken off again with `async (page) => { await page.unroute(PATTERN) }`.

```js
async (page) => {
  await page.route(PATTERN, (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()))
}
```

  The items, in the thread of the action unless another place is named:
  1. The help line: under the two buttons stands `Spurning fer til Claude sem svarar hér, og handtakið bíður hans á meðan. Athugasemd geymist með handtakinu og enginn svarar henni.` At 390 it wraps inside the panel. The line without a service user cannot be walked (both projects have one): the reviewer of Task 2 reads it.
  2. Snippet A: one thumbnail above the field with a remove button, and both buttons are enabled with an empty field. Press the remove button: the thumbnail goes and both buttons are disabled.
  3. Snippet A, type `Sjá mynd`, "Vista athugasemd": the bubble shows the text and one thumbnail under it, and the field and the tray are empty. With `execute_sql`, `select f.name, c.body from hg_files f join hg_comments c on c.id = f.comment_id where f.item_id = '<id>'` gives one row: the name is `skjaskot-`, today's day, a dash, four digits and `.png`, and the body is `Sjá mynd`. `select count(*) from hg_events where item_id = '<id>' and kind = 'file.added'` gives 0.
  4. Snippet A with an empty field, "Spyrja Claude": a bubble with only the thumbnail and no empty text block above it. `select body, asks from hg_comments where action_id = '<aid>' order by created_at desc limit 1` gives an empty body and `true`. (Signed in as the service user the question lights no mark: a question by the service user is a plain message.)
  5. Click a thumbnail: a new tab opens on an address under `/storage/v1/object/sign/hg-files/` and shows the picture. Close it.
  6. Snippet B with five files: four thumbnails and the error `Mest 4 myndir í einum skilaboðum.` Then the PDF: `Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.` and still four. Then the file of 10485761 bytes: the same text. "Vista athugasemd": one bubble with four thumbnails, two in a row at 390.
  7. The Word case: snippet A with the text line added. No thumbnail appears.
  8. The card's chat: "Til baka" to the card, snippet A with the card's field, type `Mynd á spjaldi`, press Enter at 1440 and the button "Senda" at 390: the panel is on Spjall, the bubble holds the text and the thumbnail and the chat stands at the bottom.
  9. Not a document: the tab reads "Skjöl" with no number and lists no picture, the card on the board has no file chip, and the board search for `skjaskot` does not match the card.
  10. The mirror: `node cli/huginn.mjs sync --project metta --dry-run --out .playwright-mcp/j5-mirror`. Under the folder of the scratch card the output lists `item.md` and nothing else: no `skjaskot` file and none of `a.png` to `d.png`.
  11. Failures. Snippet C with the row pattern, snippet A, type `Mynd sem bregst`, "Vista athugasemd": the bubble shows the text without a picture, the error reads `Skilaboðin voru send en ekki tókst að vista ` and the picture's name, the field is empty and the picture still waits. `select count(*) from storage.objects where bucket_id = 'hg-files' and name like '<project id>/<id>/%'` equals `select count(*) from hg_files where item_id = '<id>'` (the failed object was removed). Take the route off and press "Vista athugasemd": a second bubble with only the picture. Then snippet C with the upload pattern, snippet A, type `Fer ekki`, "Vista athugasemd": the error starts with `Gat ekki hlaðið myndinni upp`, no bubble is added, and the text and the picture stay. Take the route off, remove the picture and clear the field.
  12. A module: open the panel of any module, run snippet A with `.hg-compose textarea`: no thumbnail and no picture button. Send nothing.
  Take a screenshot of items 3, 6 and 8 at each width into `.playwright-mcp/shots/` (`j5-3-wide.png`, `j5-3-phone.png` and so on) and name them in the report. Then drop the card: `node cli/huginn.mjs item set <id> --project metta --status dropped --force`.

- [ ] **Step 2: `cli/README.md`.** In the section "Spegill", at the end of the bullet that starts `- **Skrár.** Skrá undir 10 MB`, this sentence is added:

  ```markdown
  Mynd sem var límd eða valin í spjall (röð með `comment_id`) er ekki skjal, hún er hvorki talin upp í item.md né afrituð.
  ```

- [ ] **Step 3: `CLAUDE.md`.**

  In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J5 (2026-12): pictures in chat and the help line, migration 0022. A picture can be pasted (Ctrl+V) or chosen with a small button into the thread of an action and the chat of a card: at most 4 a message, PNG, JPEG, WebP or GIF, 10 MB each. It is an `hg_files` row with `comment_id`, shows as a thumbnail in its bubble and is no document anywhere (Skjöl tab, counts, card chip, search, last movement, the mirror). The thread of an action carries one grey line that tells "Spyrja Claude" from "Vista athugasemd". See `docs/progress/NN-oskir-j5.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in". In "Folder structure": in the `lib/` list `files (file stamp and order)` becomes `files (file stamp and order, what is a document and what is a chat picture)` and `pictures (chat picture rules: types, size, count, names, paste, url reuse)` goes after `chat (...)`; the `hooks/` list gains `useComposePictures (the pictures waiting in a chat field and one send), usePictureUrls (signed thumbnail urls, kept for the life of the tab)`; the `panel/` list gains `ComposePictures (PictureTray, PictureButton), MessagePictures` after `ActionThread`; the `cli/lib/` line gains `files` after `actions`. In "hg_ tables", after `one row per (item_id, repo_path)`: `, and since 0022 comment_id: a picture in a chat message, never a document`. Add to "Migrations":

  ```markdown
  - `0022_hg_chat_pictures` : applied through MCP <date>. `hg_files` gets `comment_id` (uuid, null) with a composite foreign key `(comment_id, project_id)` to `hg_comments` on delete cascade, the check `hg_files_comment_check` (a picture has no `repo_path`) and the index `hg_files_comment_idx`; `hg_comments` gets a unique `(id, project_id)` (`hg_comments_id_project_key`). Trigger `hg_files_comment_trg` (before insert or update, `hg_files_comment`, security invoker, execute revoked from public, anon and authenticated) refuses a picture whose message is on another card or on a module (22023) and freezes `comment_id`, and `item_id` of a picture, on update. `hg_log_event` is redefined: a row with `comment_id` logs no `file.added` and no `file.updated`, so a picture is never unread as "+1 skjal". The storage object of a picture is not removed when its message is deleted (nothing deletes a message today). `npm run smoke:hg` scenario 20 covers it (`ok 20/20`).
  ```

  In "Design System", a new paragraph directly before the line that starts `Brand:`:

  ```markdown
  Óskir J5 (2026-12) adds the picture tokens at the end of the Chat block (`--hg-msg-pic-w|h|gap|radius`, a thumbnail in a bubble, 132 by 96 px; `--hg-pic-wait-size|gap`, a picture that waits above a field; `--hg-pic-remove-dot|pad|inset|bg`; `--hg-pic-btn-icon`). Classes: `.hg-pic-tray` and `.hg-pic-wait` (the waiting pictures), `.hg-pic-remove` (a `--hg-touch` target whose visible dot sits in the corner of the thumbnail), `.hg-pic-btn` (the picture button beside a chat field), `.hg-msg-pics` (the thumbnails inside `.hg-msg-body`, `hg-msg-pics-alone` when the message has no text) and `.hg-msg-pic` (one thumbnail: a button with a fixed box, so a picture that loads late moves nothing). `.hg-ar-help` is the grey help line under the two buttons of an action's thread and shares the rule of `.hg-ar-asked`. None of them has a border, stripe or bar.
  ```

  In "Key Patterns", a new bullet after "The chat lives in `item.md`":

  ```markdown
  - **A picture in chat is a file row, never a document.** A picture pasted or chosen in the thread of an action or the chat of a card is an `hg_files` row with `comment_id` (0022), in the same bucket and path form as a document. `isPicture`, `documentFiles` and `picturesByComment` in `lib/files.ts` are the only readers of the column on the web (`cli/lib/files.mjs` is the CLI copy, kept equal by the parity test): the Skjöl tab and its count, the card's file chip (`fileCountsByItem`), the search index, the last movement clock, the mirror's file list and copies (`fileTargets`) and `estimateCardHeight` read documents only, and the trigger logs no file event for a picture. Anything new that lists or counts files goes through `documentFiles`. `pull --json` and `filterSince` still carry the picture rows, on purpose. The compose rules are `lib/pictures.ts`: PNG, JPEG, WebP or GIF, at most 10 MB each and 4 a message, a pasted bitmap is named `skjaskot-<day>-<clock>`, and a paste that also carries text is a text paste (Word and Excel put a picture of the text beside it). `useComposePictures` holds the pictures waiting in one field and runs one send; `addComment` and `addActionComment` take them and write in a fixed order (`writeMessage` in `lib/api.ts`: storage, the message, the rows, one `announce` for all). A picture whose row fails is removed from storage and `PicturesLost` names it, while the message stands and the picture stays waiting. A bubble looks its pictures up by the comment id; a message with neither text nor picture is not drawn. Thumbnails read signed urls through `usePictureUrls`, which keeps them for the life of the tab and asks again after 45 minutes (`urlsToAsk`); a click asks a fresh url. Module comments take no pictures and Claude sends none. Known gap: `hg-analyse` lists a chat picture of a card that is still `new` as a file line.
  ```

  In the bullet "An action is read and answered in its reader", add `threadHelp` and `threadHelpNote` to the list of hand written keys of `vinnubord.panel.act`, and after that list the sentence `So are vinnubord.chat.pictureAdd, pictureRemove and picture.` with the three keys in backticks.

- [ ] **Step 4: `docs/progress/NN-oskir-j5.md`**, in the shape of `docs/progress/30-bid-h1.md`. Under "What Heimir checks": paste a real screenshot with Ctrl+V into the thread of an action and into the chat of a card, choose a picture with the picture button on the phone (a photo from the camera roll too), click a thumbnail, and see that the Skjöl tab and the card's file chip do not count the pictures. Under "Open": the storage object of a picture outlives a deleted message; a message whose only picture failed stays in the database as an empty message that the web does not draw; the CLI prints such a message and every picture message as a line without the picture until J6; the `hg-analyse` gap.

- [ ] **Step 5: Run.** `npm run test` and `npm run build`. Both green.

- [ ] **Step 6: Commit.** `git commit -am "docs(vinnubord): óskir J5, pictures in chat and the help line"` after `git add docs/progress/NN-oskir-j5.md`.

Verification set: the walk of Step 1 and the two commands of Step 5. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`. The migration is already applied and is compatible with the code on main before the merge: until then nothing writes `comment_id`.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's translation cache. Do not copy the file over it: another J plan built at the same time adds its own entries, and a copy would drop them.

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/oskir-j5/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main. From this merge on that sync leaves chat pictures out.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/NN-oskir-j5.md --project metta --repo-path docs/progress/NN-oskir-j5.md --note "Óskir J5: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- One action on Heimir, because only he can paste a real screenshot and choose a picture on his phone: `action add 03a9bf9a --project metta --owner H --kind yesno --title "Virkar að líma skjáskot í spjallið hjá þér?"` with a body of two sentences that says what to try (paste a screenshot with Ctrl+V into the thread of an action and into the chat of a card, and choose a picture with the picture button on the phone) and that the answer decides whether the paste or the picture button needs more work before J6.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
