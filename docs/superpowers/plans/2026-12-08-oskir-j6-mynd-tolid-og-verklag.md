# Óskir J6: Claude sees the picture. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wherever the CLI prints a message of a card chat or of an action's thread, a picture of that message is one line under it with the id `huginn file get` takes, and the `/huginn` skill tells a session to fetch and read the picture before it answers.

**Architecture:** Plan J5 made a chat picture an `hg_files` row with `comment_id` and keeps such rows out of the mirror's file list. This plan adds one line format, `Mynd: <name> #<id>`, built in one place (`cli/lib/files.mjs`) and printed by the mirror (`item.md`, `saga.md`) and by `pull` (the unanswered list, the answered list and `pull --for`). `file get` already fetches any file row by its short id. The last task adds two sentences to the skill in metta2_new.

**Tech Stack:** The Node CLI (plain ESM), vitest, Markdown.

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, section 5.8. Huginn card `03a9bf9a` on the board `metta`. Plan J6 of six, the last of the chain J1, J2, J5, J6. **Needs plan J5 on main:** `cli/lib/files.mjs` with `isPicture` and `documentFiles`, `picturesByComment` in `src/vinnubord/lib/files.ts`, and the column `hg_files.comment_id`.

## Global Constraints

- No migration, no web change, no new command and no new flag. `file get` is not changed.
- The line is `Mynd: <name> #<first 8 characters of the file id>`, the name made one line with `oneLine`. It stands directly under the message it belongs to, indented two spaces more than the head line of that message.
- A message with an empty text and a picture prints its head line ending at the colon, then the picture lines. A message with an empty text and no picture (its only picture could not be saved, plan J5) prints `(tóm skilaboð, myndin vistaðist ekki)` as its text, so a session knows what it is looking at.
- A picture is never listed under `## Skrár`, never copied to the mirror folder and never given a pointer file (plan J5). The `Mynd:` line does not go through `fileTargets`.
- `cli/lib/files.mjs` copies rules of `src/vinnubord/lib/files.ts`; `cli/lib/parity.test.mjs` proves they agree.
- Icelandic text in this plan is verbatim.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j6 -b oskir-j6` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. The line, and the mirror prints it | `cli/lib/files.mjs`, `cli/lib/parity.test.mjs`, `cli/lib/mirror.mjs`, `cli/lib/mirror.test.mjs` | M |
| 2. `pull` prints it | `cli/lib/format.mjs`, `cli/lib/format.test.mjs` | S |
| 3. The walk and docs | `cli/README.md`, `CLAUDE.md`, `docs/progress/NN-oskir-j6.md` (new) | S |
| 4. The skill text, in metta2_new | `.claude/skills/huginn/SKILL.md` in `D:/Claude Code/metta2/metta2_new` (outside this repo) | S |

Full profile for Tasks 1 to 3 (the mirror every session reads): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 and 2 on Sonnet (the format, the code that decides something and the tests are in the plan), Task 3 on Opus (the walk). Reviews on Opus. Task 4 is a transcription on Sonnet with no code review; the Fable review reads its diff.

## Review Focus

1. A question that is only a picture must not read as an empty question in `pull --unanswered`: the picture line stands right under its head line. Test: `format.test.mjs` "a question with only a picture prints its picture".
2. A file name with a line break or a `#` typed by a person must stay one line and must not break the id at the end. Test: `mirror.test.mjs` "a picture name is made one line".
3. A picture must still not appear under `## Skrár` or as a file in the mirror folder once it is printed in the thread. Test: `mirror.test.mjs` "a printed picture is still no file of the card".
4. An empty message whose picture was lost must say so, not print a bare colon. Test: `mirror.test.mjs` "an empty message without a picture says so".
5. Two pictures with the same name in one message (an iPhone names every photo `image.jpg`) must print two lines that differ by their id. Test: `mirror.test.mjs` "two pictures of one message are two lines".

---

### Task 1: The line, and the mirror prints it

**Files:**
- Modify: `cli/lib/files.mjs`, `cli/lib/parity.test.mjs`
- Modify: `cli/lib/mirror.mjs`, `cli/lib/mirror.test.mjs`

**Interfaces:**
- Consumes: `isPicture` in `cli/lib/files.mjs` and `picturesByComment` in `src/vinnubord/lib/files.ts` (plan J5); `oneLine` and `shortId` from `cli/lib/format.mjs`.
- Produces, from `cli/lib/files.mjs`:

```js
// The pictures of each message, by comment id, each list in the order of the web's sortFiles.
export function picturesByComment(files) // Map<string, object[]>
export const EMPTY_MESSAGE = '(tóm skilaboð, myndin vistaðist ekki)'
// One line per picture: `${indent}Mynd: ${oneLine(name)} #${shortId(id)}`.
export function pictureLines(pictures, indent) // string[]
// The text after the colon of a message's head line: ' ' and the first line of the text,
// '' for a message with only pictures, ' ' and EMPTY_MESSAGE for one with neither.
export function messageText(first, pictures) // string
```

- [ ] **Step 1: The failing tests.**

  `parity.test.mjs`, in the block "file rules parity with the web" (plan J5): "picturesByComment agrees": for a list of five file rows (two pictures of comment `c1` with different `created_at`, one picture of `c2`, one document with `comment_id: null`, one row without the key), the CLI's map and the web's map hold the same keys and the same ids in the same order.

  `mirror.test.mjs`, with the factories of the file. A picture row is `{ id: 'f1aaaaaa-0000-4000-8000-000000000001', name: 'skjaskot-2026-12-08-1432.png', comment_id: <the message id>, item_id: <the item id>, size: 2048, mime: 'image/png', storage_path: '<project>/<item>/x_skjaskot.png', created_at: '2026-12-08T14:32:00+00:00' }`, passed in the files the render gets.
  - In `describe('the thread of an action')`:
    - "a picture of a message is one line under it": a question by Heimir with the body `Sjá mynd` and that picture: `item.md` holds the question's head line ending in `: Sjá mynd` and, as the very next line, `  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa`.
    - "a message with only a picture ends at the colon": body `''` with the picture: the head line ends with `:` and no space, and the next line is the picture line.
    - "an empty message without a picture says so": body `''` and no picture: the head line ends with `: (tóm skilaboð, myndin vistaðist ekki)`.
    - "two pictures of one message are two lines": two rows named `image.jpg` with different ids: two lines `  Mynd: image.jpg #...` whose ids differ, in `created_at` order.
    - "a picture name is made one line": the name `a\nb #x.png` prints as one line that ends with ` #f1aaaaaa`.
  - In `describe('renderItemMd')`: "the card chat prints a picture the same way": a chat message `Mynd úr göngu` with a picture: under `## Spjall` the message line is followed by `  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa`. And "a printed picture is still no file of the card": the same item's `item.md` has no `## Skrár` section, and `planMirror` for that board plans no file target for the picture.
  - In `describe('saga.md')`: "the thread of a closed action keeps its pictures": the action of the first test closed: `saga.md` holds the same two lines.

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/mirror.test.mjs cli/lib/parity.test.mjs`.

- [ ] **Step 3: `cli/lib/files.mjs`.** Implement the four exports to the signatures. `picturesByComment` is a copy of the web's. `messageText`:

```js
export function messageText(first, pictures) {
  if (first !== '') return ` ${first}`
  return pictures.length ? '' : ` ${EMPTY_MESSAGE}`
}
```

- [ ] **Step 4: `cli/lib/mirror.mjs`.**
  - Where `renderItemMd` and `renderSagaMd` get `extra.comments` from their caller (`itemTargets`), the caller also passes `pictures: picturesByComment(data.files ?? [])` in `extra`. Both renders read `const pictures = extra.pictures ?? new Map()`.
  - `threadLines(thread, participants, serviceId, pictures = new Map())`, and `actionBlock` passes it through (one more trailing parameter with the same default). Its loop body becomes:

```js
    const pics = pictures.get(c.id) ?? []
    const [first = '', ...rest] = multiLine(c.body).split('\n')
    const ask = c.asks && c.user_id !== serviceId ? ` (spurning) #${shortId(c.id)}` : ''
    lines.push(`- ${iso(c.created_at)} ${person(c.user_id, participants)}${ask}:${messageText(first, pics)}`)
    for (const line of rest) lines.push(line ? `  ${line}` : '')
    lines.push(...pictureLines(pics, '  '))
```

  - The `## Spjall` loop of `renderItemMd` gets the same three changes: `pics`, `:${messageText(first, pics)}` in place of `: ${first}`, and `lines.push(...pictureLines(pics, '  '))` after the rest lines.
  - Nothing else in the file changes. `fileTargets` is not touched.

- [ ] **Step 5: Run.** `npx vitest run cli/lib/mirror.test.mjs cli/lib/parity.test.mjs` and `npm run test`. Both green.

- [ ] **Step 6: Commit.** `git commit -am "feat(vinnubord): the mirror prints the pictures of a message under it"`.

Verification set: the two commands of Step 5. Nothing else.

---

### Task 2: `pull` prints it

**Files:**
- Modify: `cli/lib/format.mjs`, `cli/lib/format.test.mjs`

**Interfaces:**
- Consumes: `picturesByComment`, `pictureLines`, `EMPTY_MESSAGE` from `cli/lib/files.mjs` (Task 1). `files.mjs` imports `oneLine` and `shortId` from `format.mjs` and `format.mjs` now imports from `files.mjs`: both use the names only inside functions, so the cycle is harmless in ESM. If the test run shows an import error anyway, move `pictureLines` into `format.mjs`, export it from there, and let `mirror.mjs` import it from `format.mjs`.
- Produces: `unanswered(data)` returns `{ asks, chat, pictures }` with `pictures` the map of `picturesByComment(data.files ?? [])`. `unansweredJson` gives every message `pictures: [{ id, name }]`.

- [ ] **Step 1: The failing tests**, in `format.test.mjs`. The picture row is the one of Task 1, in `data.files`.
  - In `describe('unanswered')`:
    - "a question with a picture prints it under its text": the text of `unansweredText` holds the question's body line and, as the next line, `    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa`.
    - "a question with only a picture prints its picture": body `''`: the line after the question's head line (`  Spurning #..., H, ...:`) is the picture line.
    - "an empty question without a picture says so": the line after the head line is `    (tóm skilaboð, myndin vistaðist ekki)`.
    - "unanswered card chat prints its picture": the same for a chat message under `## Ósvarað spjall á spjöldum`.
    - "the json carries the pictures": `unansweredJson(unanswered(data)).asks[0].questions[0].pictures` equals `[{ id: 'f1aaaaaa-0000-4000-8000-000000000001', name: 'skjaskot-2026-12-08-1432.png' }]`, and a message without one has `pictures: []`.
  - In the `describe` that covers the answered list of `pull` (the test of "ósvöruð spurning í þræði"): "a pending question of a closed action prints its picture": the line after `  - Spurning, H, ...` is `    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa`.
  - In `describe('mineText')`: "a question to Claude prints its picture": on the service user's list, the line after the question line of an ask (three spaces of indent) is `     Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa` (five spaces).

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/format.test.mjs`.

- [ ] **Step 3: `format.mjs`.**
  - `unanswered(data)`: add `pictures: picturesByComment(data.files ?? [])` to the returned object.
  - `unansweredJson(u)`: `messageJson` becomes a function of the message and the map and adds `pictures: (u.pictures?.get(c.id) ?? []).map((f) => ({ id: f.id, name: f.name }))`.
  - `unansweredText(u, participants)`: `message(word, c)` returns the head line, then `bodyLines(c.body)`, then `pictureLines(pics, '    ')`; when the body gives no line and there is no picture it returns the head line and `    ${EMPTY_MESSAGE}`.
  - `answerLine`: each pending question line is followed by `pictureLines(pics, '    ')`, with the map computed once in the caller from `data.files` and passed down, or computed in `answerLine` from `data` (it already receives `data`).
  - `mineText`: after the line of each question of an ask (the line built from `l.asks`), `pictureLines(pics, '     ')`, the map computed once at the top of the function from `data.files`.

- [ ] **Step 4: Run.** `npx vitest run cli/lib/format.test.mjs`, `npm run test` and `npm run build`. All green.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): pull prints the pictures of a question under it"`.

Verification set: the three commands of Step 4. Nothing else.

---

### Task 3: The walk and docs

**Files:**
- Modify: `cli/README.md`, `CLAUDE.md`
- Create: `docs/progress/NN-oskir-j6.md` (the next free number in `docs/progress/` at build time)

- [ ] **Step 1: Walk it**, with the CLI of the worktree and the worktree's preview (`npm run build && npm run preview`, port 4173, signed in as the smoke user). SQL goes through the Supabase MCP `execute_sql` on project `czdjxtsjgughimlazdmu` (confirm the ref with `list_projects` first) and names only rows of the scratch card.
  1. `node cli/huginn.mjs item create --project metta --title "Prófanir: mynd í tólinu J6" --status waiting --waiting-on C --json`, and on it `node cli/huginn.mjs action add <id> --project metta --owner C --kind check --title "Prófun: spurning með mynd" --body "Prófun J6."`.
  2. On the preview, open the card, and in its chat paste a picture with the paste snippet of plan J5 (its Task 12, snippet A), type `Mynd úr göngu J6` and send. The bubble shows the text and the thumbnail.
  3. A person's question with a picture is seeded, because the preview is signed in as the service user. Read the picture row of item 2: `select id, name, storage_path, size from hg_files where item_id = '<id>' and comment_id is not null`. Then, with Heimir's `user_id` from `hg_participants` (`short = 'H'`, project metta):

     ```sql
     with q as (
       insert into hg_comments (project_id, action_id, body, user_id, asks)
       values ('<project id>', '<action id>', '', '<user id of H>', true)
       returning id, project_id, item_id
     )
     insert into hg_files (project_id, item_id, name, storage_path, size, mime, uploaded_by, comment_id)
     select q.project_id, q.item_id, 'skjaskot-spurning.png', '<storage_path of item 2>', <size of item 2>, 'image/png', '<user id of H>', q.id
     from q;
     ```

     If a stamp trigger refuses the second insert, do not work around it: seed the question alone (the first insert on its own, with the body `Spurning án myndar`), say so in the progress doc, and items 4 and 5 then use the picture of item 2 through the card chat instead.
  4. `node cli/huginn.mjs pull --unanswered --project metta`: under the scratch card and its action stands `  Spurning #<8 stafir>, H, <tími>:` and, as the next line, `    Mynd: skjaskot-spurning.png #<8 stafir>`. `node cli/huginn.mjs pull --unanswered --project metta --json` has that question with `pictures` holding one entry.
  5. `node cli/huginn.mjs file get <the 8 characters of the picture line> --project metta --out "$TEMP/j6-mynd.png"`, then open that file with the Read tool: it is the picture pasted in item 2.
  6. `node cli/huginn.mjs sync --project metta` from the worktree (it writes the untracked folder `docs/huginn/` of the worktree, which is never added to a commit). In the scratch card's folder `item.md` holds, under the action, `Spjall í handtakinu:` with the question's head line ending at the colon and `  Mynd: skjaskot-spurning.png #...` under it; under `## Spjall` the line of `Mynd úr göngu J6` with its `  Mynd:` line under it; and no `## Skrár` section. The folder holds no `.png` and no pointer file.
  7. Answer it the way a session does: `node cli/huginn.mjs comment reply <action id> --project metta --to <question id> --body "Prófun J6: myndin sést."`. `pull --unanswered` no longer lists the card.
  Then drop the card: `node cli/huginn.mjs item set <id> --project metta --status dropped --force`, and delete the worktree's `docs/huginn/` folder.

- [ ] **Step 2: `cli/README.md`.** In the section about the mirror, after the sentence plan J5 added about pictures not being files:

  ```markdown
  Mynd í skilaboðum stendur sem ein lína undir þeim, bæði í `## Spjall` og í spjalli handtaks: `Mynd: skjaskot-2026-12-08-1432.png #1a2b3c4d`. Auðkennið er það sem `huginn file get 1a2b3c4d --out <skrá>` tekur. Sama lína stendur undir spurningu í `pull --unanswered`, og `--json` þar ber `pictures` á hverjum skilaboðum.
  ```

- [ ] **Step 3: `CLAUDE.md`.** In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J6 (2026-12): the CLI shows the pictures of a message, no migration. Wherever a message of a card chat or an action's thread is printed (`item.md`, `saga.md`, `pull --unanswered` and its `--json`, the answered list of `pull`, `pull --for`), each picture of it is one line under it, `Mynd: <name> #<id>`, and `huginn file get <id> --out <file>` fetches it. A message with only a picture ends at the colon; one whose picture was lost reads "(tóm skilaboð, myndin vistaðist ekki)". The `/huginn` skill in metta2_new tells a session to fetch and read the picture before it answers. See `docs/progress/NN-oskir-j6.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in". In "Key Patterns", at the end of the bullet "The chat lives in `item.md`": `A picture of a message (an hg_files row with comment_id, plan J5) is never a file of the card in the mirror; it is one line under its message, "Mynd: <name> #<id>" (pictureLines in cli/lib/files.mjs), and a session fetches it with huginn file get.`

- [ ] **Step 4: `docs/progress/NN-oskir-j6.md`**, in the shape of `docs/progress/30-bid-h1.md`. "What Heimir checks": ask Claude a question with a screenshot in an action, and see that the answer speaks about what the picture shows.

- [ ] **Step 5: Commit.** `git commit -am "docs(vinnubord): óskir J6, the CLI shows the pictures of a message"` after `git add docs/progress/NN-oskir-j6.md`.

Verification set: the walk of Step 1. Nothing else.

---

### Task 4: The skill text, in metta2_new

This task runs after the merge of Tasks 1 to 3 (see "Merge"), because the text names a line the CLI must already print. It changes one file of another repo, `D:/Claude Code/metta2/metta2_new`, on a branch of its own there, by that repo's Branch workflow. It is a small task under the Small task profile: one file, no code, one verification.

**Files:**
- Modify: `.claude/skills/huginn/SKILL.md` in `D:/Claude Code/metta2/metta2_new`

- [ ] **Step 1: The branch.** In `D:/Claude Code/metta2/metta2_new`: `git fetch origin`, then `git worktree add .claude/worktrees/huginn-mynd-j6 -b huginn-mynd-j6 origin/main`. All edits of this task are made in that worktree. Nothing is replaced or reworded: two additions.

- [ ] **Step 2: "Spurt í handtaki og ósvarað spjall", under "Hvernig svar er skrifað".** Directly after the bullet that starts `- Svarið byrjar á svarinu sjálfu.`, add:

```markdown
- Ef skilaboðin bera mynd stendur lína undir þeim í `pull --unanswered` og í `item.md`: `Mynd: <nafn> #1a2b3c4d`. Sæktu myndina og lestu hana áður en þú svarar: `huginn file get 1a2b3c4d --out <skrá>` í scratchpad lotunnar eða kerfistemp, svo Read á skrána. Mynd er aldrei sótt inn í repoið. Skilaboð sem lesast "(tóm skilaboð, myndin vistaðist ekki)" eru spurning þar sem myndin komst ekki inn: svarið biður um hana aftur.
```

- [ ] **Step 3: The prompt for the subagent**, in the same section, inside the fenced block. Its numbered step 1 ends with the sentence `Lestu það í repoinu sem svarið kallar á.` Directly after that sentence, in the same step, add:

```text
Ef lína sem byrjar á Mynd: stendur undir skilaboðunum, sæktu myndina með huginn file get <átta stafa auðkennið aftast í línunni> --out <skrá í $TEMP> og lestu hana með Read áður en þú svarar.
```

- [ ] **Step 4: Verify.** `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" --help` lists `file get`. `perl -CSD -ne 'while(/[\x{2014}\x{2013}\x{2212}]/g){$c++} END{print $c//0}' .claude/skills/huginn/SKILL.md` prints 0. `git diff --stat` shows the one file with insertions only.

- [ ] **Step 5: Commit, review, merge.** `git commit -am "docs(huginn): a session fetches and reads a picture before it answers"` with the trailer, `git push origin huginn-mynd-j6`. A Fable review of `git diff origin/main...HEAD` reads the two additions against section 5.8 of the spec; a fix is reviewed again. Then `git fetch origin`, `git rebase origin/main`, `git push origin HEAD:main`, `git push origin --delete huginn-mynd-j6`, `git worktree remove .claude/worktrees/huginn-mynd-j6` and `git branch -D huginn-mynd-j6` from the main folder, and there `git pull --ff-only origin main` and `npm run check:escapes`.

Verification set: the three checks of Step 4. Nothing else.

---

## Merge

Tasks 1 to 3: after the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main. Then Task 4.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After Task 4 is merged: `file add 03a9bf9a docs/progress/NN-oskir-j6.md --project metta --repo-path docs/progress/NN-oskir-j6.md --note "Óskir J6: tólið sýnir myndir í skilaboðum, hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
