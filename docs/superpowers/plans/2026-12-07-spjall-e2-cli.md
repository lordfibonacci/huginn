# Spjall E2: the CLI for chat in an action. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A session can see in one line whether a question waits on Claude, print only what waits, answer inside the action, and read the whole thread in `item.md`.

**Architecture:** Everything is text over the rules plan E1 built (`cli/lib/thread.mjs`, `mine.mjs`). One new write command (`comment reply`), one new read flag (`pull --unanswered`), and marks in the existing outputs (`pull`, `pull --for`, `pull --brief`, `item.md`, `saga.md`, `STATUS.md`). No migration, no web change.

**Tech Stack:** Node (ESM, `.mjs`), supabase-js, vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-spjall-i-handtaki-design.md`, section 7. Huginn card `03a9bf9a` on the board `metta`. This is plan E2 of five; it needs plan E1 on main.

## Global Constraints

- Output is deterministic: the same data and the same day give the same string byte for byte. Dates are printed with the file's own `iso()`, every database string outside `--json` goes through `oneLine` (or `multiLine` in `mirror.mjs`).
- Every Icelandic string in this plan is verbatim. Do not reword one.
- `pull --json` (the whole board) is not changed: the new columns are already in the rows.
- The CLI never writes `asks: true`: a question is asked by a person on the web. A message the service user writes is an answer.
- No em dashes and no hyphen dashes as punctuation, in code comments, docs and commit messages.
- Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer for the model that wrote the commit.
- Build in a worktree: `git worktree add .superpowers/wt/spjall-e2 -b spjall-e2` from the main checkout, `npm install` there, copy `.env`. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. `comment reply` | `cli/lib/write.mjs`, `write.test.mjs`, `ops.mjs`, `commands.mjs` | M |
| 2. What waits for an answer: `unanswered`, `pull --unanswered`, `pull --brief` | `cli/lib/format.mjs`, `format.test.mjs`, `cli/huginn.mjs`, `cli/lib/config.mjs` | M |
| 3. Marks in `pull` and `pull --for` | `cli/lib/format.mjs`, `format.test.mjs` | M |
| 4. The mirror | `cli/lib/mirror.mjs`, `mirror.test.mjs` | M |
| 5. Docs | `cli/README.md`, `CLAUDE.md`, `docs/progress/27-spjall-e2.md` (new) | S |

Not a small task (shared CLI that every session reads). Full profile: a review after each task, a Fable review of the whole branch, a review of every fix round. All four code tasks on Sonnet (the strings and signatures are in the plan), reviews of Tasks 1 to 4 on Opus, Task 5 on Sonnet.

Implementer verification set, for every task: `npx vitest run cli` and `npm run build`. Task 1 also runs the two live commands in its Step 6. Nothing else needs checking by an implementer.

## Review Focus

1. A reply written without `--to` while a question is pending would answer a question the session never read. Test: `write.test.mjs` "refuses without --to while a question is pending".
2. `pull --unanswered` must print nothing but one line when nothing waits, so a session start costs nothing. Test: `format.test.mjs` "nothing waiting is one line".
3. A message in an action must not be counted or printed as card chat. Test: `format.test.mjs` "an action message is not unanswered card chat", `mirror.test.mjs` "Spjall leaves out action messages".
4. A closed action with a question nobody answered must show the question in "Svarað síðan síðast", or the question is lost when the action is acked. Test: `format.test.mjs` "an answer with an unanswered question prints the question".
5. A body with line breaks or control characters in a question must not break the markdown of `pull --unanswered` or `item.md`. Test: `format.test.mjs` "a question body keeps its lines and loses control characters".

---

### Task 1: `comment reply`

**Files:**
- Modify: `cli/lib/write.mjs` (`KIND_NONE`, `replyTarget`), `cli/lib/write.test.mjs`
- Modify: `cli/lib/ops.mjs` (`TABLE`, `listThread`, `addActionComment`)
- Modify: `cli/lib/commands.mjs` (`comment.reply`)

**Interfaces:**
- Consumes: `pendingAsks`, `serviceIdOf` from `cli/lib/thread.mjs` (plan E1).
- Produces: the command `huginn comment reply <aid> --body ".." [--to <cid>]`; `replyTarget(pending, thread, to): string | null` in `write.mjs`; `listThread(client, actionId)` and `addActionComment(client, { projectId, actionId, itemId, userId, body, replyTo })` in `ops.mjs`.

The command framework takes an exact number of positional arguments (`args`), so the thread command is its own sub command and `comment add <item>` stays as it is.

- [ ] **Step 1: Write the failing tests** in `write.test.mjs`:

```js
describe('replyTarget', () => {
  const q = (id) => ({ id })
  const thread = [q('aaaaaaaa-0000-4000-8000-000000000001'), q('bbbbbbbb-0000-4000-8000-000000000002')]

  it('no question pending and no --to: a plain message', () => {
    expect(replyTarget([], thread, undefined)).toBeNull()
  })

  it('refuses without --to while a question is pending', () => {
    expect(() => replyTarget([thread[0], thread[1]], thread, undefined)).toThrow(
      'Handtakið bíður svars. Gefðu --to með auðkenni yngstu spurningarinnar sem þú last: #aaaaaaaa, #bbbbbbbb.',
    )
  })

  it('--to takes a prefix of a message in the thread', () => {
    expect(replyTarget([thread[0]], thread, 'aaaaaaaa')).toBe('aaaaaaaa-0000-4000-8000-000000000001')
  })

  // Added after plan E1 (its open item 2): a reply that names a note, a Claude
  // message or an answered question answers nothing.
  it('--to that names a message that is not a pending question is refused', () => {
    expect(() => replyTarget([thread[0]], thread, 'bbbbbbbb')).toThrow(
      'Auðkennið bbbbbbbb er ekki ósvöruð spurning í þræðinum. Ósvaraðar: #aaaaaaaa.',
    )
    expect(() => replyTarget([], thread, 'aaaaaaaa')).toThrow(
      'Engin spurning bíður svars í þessu handtaki, slepptu --to.',
    )
  })

  it('--to that is not in the thread is refused', () => {
    expect(() => replyTarget([thread[0]], thread, 'cccccccc')).toThrow(
      'Auðkennið cccccccc passar ekki við nein skilaboð í þræðinum í verkefninu.',
    )
  })
})
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run cli/lib/write.test.mjs`. Expected: FAIL, `replyTarget` is not exported.

- [ ] **Step 3: `write.mjs`.** `KIND_NONE` gains `comment: 'nein skilaboð í þræðinum'`. Add:

```js
// The question a reply of the service user names (reply_to), or null for a
// plain message. pending are the unanswered questions of the action, oldest
// first, thread is every message of it. A session must say which question it
// read, so a question that arrived meanwhile is not answered by accident.
export function replyTarget(pending, thread, to) {
  if (to !== undefined) {
    const id = pickOne(thread, to, 'comment').id
    if (pending.length === 0) throw new Error('Engin spurning bíður svars í þessu handtaki, slepptu --to.')
    if (!pending.some((q) => q.id === id)) {
      const ids = pending.map((q) => `#${String(q.id).slice(0, 8)}`).join(', ')
      throw new Error(`Auðkennið ${to} er ekki ósvöruð spurning í þræðinum. Ósvaraðar: ${ids}.`)
    }
    return id
  }
  if (pending.length > 0) {
    const ids = pending.map((q) => `#${String(q.id).slice(0, 8)}`).join(', ')
    throw new Error(`Handtakið bíður svars. Gefðu --to með auðkenni yngstu spurningarinnar sem þú last: ${ids}.`)
  }
  return null
}
```

- [ ] **Step 4: `ops.mjs`.** `TABLE` gains `comment: 'hg_comments'`. Add, after `addComment`:

```js
// Every message of one action, in time order.
export async function listThread(client, actionId) {
  const { data, error } = await client
    .from('hg_comments')
    .select('*')
    .eq('action_id', actionId)
    .order('created_at')
    .order('id')
  if (error) fail('Gat ekki sótt skilaboð handtaksins', error)
  return data ?? []
}

export async function addActionComment(client, { projectId, actionId, itemId, userId, body, replyTo }) {
  const { data, error } = await client
    .from('hg_comments')
    .insert({ project_id: projectId, item_id: itemId, action_id: actionId, body, user_id: userId, reply_to: replyTo ?? null })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað skilaboðin', error)
  return data
}
```

- [ ] **Step 5: `commands.mjs`.** In the `comment` group, after `add`:

```js
    reply: {
      usage: 'comment reply <aid> --body ".." [--to <cid>]',
      args: 1,
      spec: { body: 'value', to: 'value' },
      async run(flags, [aid]) {
        const body = need(flags, 'body')
        const { client, user, project } = await context(flags)
        const a = await findById(client, 'action', project.id, aid)
        const [thread, participants] = await Promise.all([listThread(client, a.id), listParticipants(client, project.id)])
        const serviceId = serviceIdOf(participants)
        const replyTo = replyTarget(pendingAsks(a, thread, serviceId), thread, flags.to)
        const c = await addActionComment(client, {
          projectId: project.id, actionId: a.id, itemId: a.item_id, userId: user.id, body, replyTo,
        })
        const left = pendingAsks(a, [...thread, c], serviceId).map((q) => q.id)
        const still = left.length ? ` Enn ósvarað í þræðinum: ${left.map((id) => `#${shortId(id)}`).join(', ')}.` : ''
        return {
          json: { ok: true, id: c.id, pending: left },
          text: `Svar skráð #${shortId(c.id)} í handtak #${shortId(a.id)}.${still}`,
        }
      },
    },
```

Add the imports the file lacks (`listThread`, `addActionComment`, `listParticipants` from `./ops.mjs`, `replyTarget` from `./write.mjs`, `pendingAsks` and `serviceIdOf` from `./thread.mjs`). `need(flags, 'body')` refuses an empty body as it does for `comment add`.

- [ ] **Step 6: Run, then try it live on a throwaway card.** `npx vitest run cli` and `npm run build`. Then, from the worktree, against the live board (the service user's own rows, removed at the end):

```bash
node cli/huginn.mjs item create --project metta --title "Huginn: prófun þráðar" --body-file /dev/null --waiting-on C --json     # note the id
node cli/huginn.mjs action add <item id> --project metta --owner C --title "Prófa þráð" --body "Prófun, má eyða." --json   # note the id
node cli/huginn.mjs comment reply <action id> --project metta --body "Fyrsta lína í þræði."
node cli/huginn.mjs comment reply <action id> --project metta --body "Önnur." --to 00000000
node cli/huginn.mjs item close <item id> --project metta --dropped --force
```

Expected: the third command prints `Svar skráð #........ í handtak #.........`; the fourth fails with `Auðkennið 00000000 passar ekki við nein skilaboð í þræðinum í verkefninu.`; the last one drops the card. If `item create` refuses an empty body file, give it a one line temp file instead. Paste the four outputs into the report.

- [ ] **Step 7: Commit.** `git commit -am "feat(vinnubord): huginn comment reply, an answer inside an action"`

---

### Task 2: What waits for an answer

**Files:**
- Modify: `cli/lib/format.mjs` (`unanswered`, `unansweredJson`, `unansweredText`, `briefCounts`, `briefLine`), `cli/lib/format.test.mjs`
- Modify: `cli/huginn.mjs` (`pull`, the help text), `cli/lib/config.mjs` (`BOOLEAN_FLAGS`)

**Interfaces:**
- Consumes: `threadsByAction`, `askOf`, `serviceIdOf` from `thread.mjs`; `isOpen` from `status.mjs`.
- Produces, from `format.mjs`:
  - `unanswered(data): { asks: { item, action, asks }[], chat: { item, comment }[] }`
  - `unansweredJson(u)`, `unansweredText(u, participants): string`
  - `briefCounts` entries of the service user gain `asks` and `chat`; `briefLine` prints them.
- Produces: `huginn pull --unanswered` (with `--json`).

Definitions, verbatim from spec section 6:
- `asks`: every action with `askOf(action, thread, serviceId).length > 0` on an item that is open (`isOpen`), sorted by the `created_at` of its oldest pending question, then action id.
- `chat`: every open item (`isOpen`, so Í bið counts) whose newest comment with `action_id` null (and `item_id` the item) was not written by the service user, sorted by that comment's `created_at`, then item id. "Newest" is by `created_at`, ties by `id`.

- [ ] **Step 1: Write the failing tests** in `format.test.mjs`. Add `unanswered`, `unansweredJson` and `unansweredText` to the import, and this fixture and block (it uses the file's `item`, `action`, `board` and participants):

```js
function comment(id, by, minute, extra = {}) {
  return {
    id, project_id: 'pr', item_id: 'i02', module_id: null, body: `Texti ${id}`, user_id: by,
    created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: null, asks: false, reply_to: null, ...extra,
  }
}

describe('unanswered', () => {
  const cards = [item('i02', 'waiting', { waiting_on: 'u-h' }), item('i03', 'parked'), item('i04', 'done')]
  const acts = [
    action('a1', { title: 'Senda prófpóst' }),
    action('a2', { title: 'Lokað', done_at: '2026-12-07T11:00:00+00:00', done_by: 'u-h', handled_at: '2026-12-07T11:00:00+00:00' }),
    action('a3', { item_id: 'i04', title: 'Á loknu spjaldi' }),
  ]
  const none = board(cards, { actions: acts })

  it('nothing waiting is one line', () => {
    expect(unansweredText(unanswered(none), participants)).toBe('Ósvarað: ekkert.')
    expect(unansweredJson(unanswered(none))).toEqual({ asks: [], chat: [] })
  })

  it('lists a pending question with its ids, and skips closed actions and closed cards', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Úr hallo@ eða mínu eigin?' }),
        comment('c2', 'u-h', '02', { action_id: 'a2', asks: true }),
        comment('c3', 'u-h', '03', { action_id: 'a3', item_id: 'i04', asks: true }),
      ],
    })
    expect(unansweredText(unanswered(data), participants)).toBe(
      [
        '# Ósvarað (1)',
        '',
        '## Spurt í handtökum (1)',
        '',
        '- Spjald: Verk i02 #i02',
        '  Handtak: Senda prófpóst #a1',
        '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
        '    Úr hallo@ eða mínu eigin?',
        '',
      ].join('\n'),
    )
    expect(unansweredJson(unanswered(data))).toEqual({
      asks: [
        {
          item_id: 'i02', item_title: 'Verk i02', action_id: 'a1', action_title: 'Senda prófpóst',
          questions: [{ id: 'c1', user_id: 'u-h', created_at: '2026-12-07T10:01:00+00:00', body: 'Úr hallo@ eða mínu eigin?' }],
        },
      ],
      chat: [],
    })
  })

  it('an answered question is gone, a question after the answer is back', () => {
    const asked = comment('c1', 'u-h', '01', { action_id: 'a1', asks: true })
    const reply = comment('c2', 'u-c', '02', { action_id: 'a1', reply_to: 'c1' })
    const again = comment('c3', 'u-h', '03', { action_id: 'a1', asks: true })
    expect(unanswered(board(cards, { actions: acts, comments: [asked, reply] })).asks).toEqual([])
    expect(unanswered(board(cards, { actions: acts, comments: [asked, reply, again] })).asks[0].asks.map((c) => c.id)).toEqual(['c3'])
  })

  it('lists card chat whose newest message is from a person, on parked cards too', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c1', 'u-c', '01'),
        comment('c2', 'u-a', '02', { body: 'Hvað með þetta?' }),
        comment('c3', 'u-h', '03', { item_id: 'i03', body: 'Geymt' }),
        comment('c4', 'u-h', '04', { item_id: 'i04' }),
      ],
    })
    expect(unansweredText(unanswered(data), participants)).toBe(
      [
        '# Ósvarað (2)',
        '',
        '## Ósvarað spjall á spjöldum (2)',
        '',
        '- Spjald: Verk i02 #i02',
        '  Skilaboð #c2, Á, 2026-12-07T10:02:00.000Z:',
        '    Hvað með þetta?',
        '',
        '- Spjald: Verk i03 #i03',
        '  Skilaboð #c3, H, 2026-12-07T10:03:00.000Z:',
        '    Geymt',
        '',
      ].join('\n'),
    )
  })

  it('card chat answered by the service user is not listed', () => {
    const data = board(cards, { actions: acts, comments: [comment('c1', 'u-h', '01'), comment('c2', 'u-c', '02')] })
    expect(unanswered(data).chat).toEqual([])
  })

  it('an action message is not unanswered card chat', () => {
    const data = board(cards, {
      actions: acts,
      comments: [comment('c1', 'u-c', '01'), comment('c2', 'u-h', '02', { action_id: 'a1' })],
    })
    expect(unanswered(data)).toEqual({ asks: [], chat: [] })
  })

  it('a question body keeps its lines and loses control characters', () => {
    const data = board(cards, {
      actions: acts,
      comments: [comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Lína eitt\r\n\r\n# ekki fyrirsögn\u001b[31m\nLína þrjú' })],
    })
    expect(unansweredText(unanswered(data), participants).split('\n').slice(6, 9)).toEqual([
      '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
      '    Lína eitt',
      '    # ekki fyrirsögn[31m',
    ])
  })

  it('two pending questions in one action print in time order', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c2', 'u-h', '05', { action_id: 'a1', asks: true, body: 'Seinni' }),
        comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Fyrri' }),
      ],
    })
    const lines = unansweredText(unanswered(data), participants).split('\n')
    expect(lines.filter((l) => l.startsWith('  Spurning'))).toEqual([
      '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
      '  Spurning #c2, H, 2026-12-07T10:05:00.000Z:',
    ])
  })
})

describe('briefLine with questions and chat', () => {
  it('prints only the parts that are above zero, in a fixed order', () => {
    const base = [{ short: 'C', display_name: 'Claude', count: 5 }, { short: 'H', display_name: 'Heimir', count: 9 }]
    const withC = (extra) => [{ ...base[0], ...extra }, base[1]]
    expect(briefLine(withC({ answers: 0, asks: 0, chat: 0 }))).toBe('Huginn: 5 bíða Claude, 9 bíða Heimis')
    expect(briefLine(withC({ answers: 1, asks: 2, chat: 1 }))).toBe(
      'Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 9 bíða Heimis',
    )
    expect(briefLine(withC({ answers: 0, asks: 2, chat: 0 }))).toBe('Huginn: 5 bíða Claude (spurt: 2), 9 bíða Heimis')
    expect(briefLine(withC({ answers: 0, asks: 0, chat: 3 }))).toBe('Huginn: 5 bíða Claude (ósvarað spjall: 3), 9 bíða Heimis')
  })

  it('briefCounts gives the service user asks and chat, and counts an ask line', () => {
    const cards = [item('i02', 'waiting', { waiting_on: 'u-h' })]
    const data = board(cards, {
      actions: [action('a1')],
      comments: [comment('c1', 'u-h', '01', { action_id: 'a1', asks: true }), comment('c2', 'u-a', '02')],
    })
    const counts = briefCounts(data, participants, TODAY)
    const c = counts.find((x) => x.short === 'C')
    expect([c.count, c.answers, c.asks, c.chat]).toEqual([1, 0, 1, 1])
    expect(counts.find((x) => x.short === 'H').count).toBe(0)
    expect(counts.find((x) => x.short === 'H').asks).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run cli/lib/format.test.mjs`. Expected: FAIL, the three exports are missing.

- [ ] **Step 3: `format.mjs`.** Imports gain `askOf, serviceIdOf, threadsByAction` from `./thread.mjs`. Add the three functions with these signatures and outputs:

  - `export function unanswered(data)`: as defined above. `serviceId` is `serviceIdOf(data.participants ?? [])`.
  - `export function unansweredJson(u)`: the shape the second test pins (`asks[].questions` are `{ id, user_id, created_at, body }` of each pending question, `chat[]` is `{ item_id, item_title, comment: { id, user_id, created_at, body } }`), raw values, no `oneLine`.
  - `export function unansweredText(u, participants)`: `'Ósvarað: ekkert.'` when both lists are empty. Otherwise `# Ósvarað (<asks + chat>)`, a blank line, then the section `## Spurt í handtökum (<n>)` when `asks` is not empty and the section `## Ósvarað spjall á spjöldum (<n>)` when `chat` is not empty, each followed by a blank line and its entries, each entry followed by a blank line, exactly as the tests show. The title of an action is `oneLine(partsOf(action).title)`. A body is printed with a local helper:

    ```js
    // A body in full: its own lines, each made safe and indented, empty lines dropped.
    function bodyLines(text) {
      return String(text ?? '')
        .split(/\r\n?|\n/)
        .map((l) => oneLine(l))
        .filter(Boolean)
        .map((l) => `    ${l}`)
    }
    ```

  - `briefCounts`: compute `const u = unanswered(data)` once; the service user's entry gains `asks: u.asks.length` and `chat: u.chat.length` beside `answers`.
  - `briefLine`: the bracket is built from the parts `óunnin svör: N`, `spurt: N`, `ósvarað spjall: N`, in that order, each only when its number is above zero (`undefined` counts as zero), joined with `, `; no bracket when none is. Update the comment above it with the new example line from the test.

- [ ] **Step 4: `config.mjs` and `huginn.mjs`.** `BOOLEAN_FLAGS` gains `'unanswered'`. In `pull`:
  - validation, beside the others: `if (flags.unanswered !== undefined && (flags.brief !== undefined || flags.since !== undefined || flags.for !== undefined || flags.all !== undefined)) throw new Error('--unanswered fer ekki með --brief, --since, --for eða --all.')`
  - after the `--for` branch: `if (flags.unanswered) { const u = unanswered(data); out(flags.json ? unansweredJson(u) : unansweredText(u, data.participants), flags); return }`
  - the help text gains, under the `pull --brief` line and aligned with it: `pull --unanswered    Aðeins það sem bíður svars Claude: spurningar í handtökum og ósvarað spjall`

- [ ] **Step 5: Run.** `npx vitest run cli` and `npm run build`, then `node cli/huginn.mjs pull --unanswered --project metta` and `node cli/huginn.mjs pull --brief --project metta` against the live board. Expected: the tests are green; the first live command prints `Ósvarað: ekkert.` or a list in the shape of the tests; the second prints one line that starts with `Huginn: `. Paste both outputs into the report.

- [ ] **Step 6: Commit.** `git commit -am "feat(vinnubord): pull --unanswered, and questions and chat in the brief line"`

---

### Task 3: Marks in `pull` and `pull --for`

**Files:**
- Modify: `cli/lib/format.mjs` (`itemLine`, `actionLine`, `subLines`, `answerLine`, `statusMarkdown`, `mineText`), `cli/lib/format.test.mjs`

**Interfaces:**
- Consumes: `boardToday(...).asked`, `mineAsked`, the `ask` line and `reply` of `mineNow` (plan E1); `pendingAsks`, `askOf`, `replyOf`, `threadsByAction`, `serviceIdOf` from `thread.mjs`; `unanswered` from Task 2.
- Produces: `itemLine(item, participants, snooze = null, asked = false)`; the outputs below.

The outputs, verbatim. `<iso>` is `oneLine(iso(stamp))`, `#<id>` is `#${shortId(id)}`.

1. **`itemLine` for an asked card** (`day.asked` has it): the tone is `toneOf(item, participants, snoozeMap, new Set([item.id]))` and the who part reads `bíður <short of the service user>, spurt í handtaki`, for example `[gold] Verk i02, Bíður, bíður C, spurt í handtaki, 2026-10-30T10:00:00.000Z #i02`. A snooze still wins: with `snooze` set the line is as today.
2. **`statusMarkdown` groups:** an asked card is listed under the heading of the service user (`waitingHeading(serviceId, participants)`, "Bíður Claude"), not under its `waiting_on`. That heading is created when only asked cards belong to it.
3. **`statusMarkdown`, a new section** directly after "Svarað síðan síðast" (and before the groups), only when `unanswered(data).asks` is not empty, in default and `all` mode alike:

   ```
   ## Spurt í handtökum
   - H, <iso of the oldest pending question>: Senda prófpóst (Verk i02 #i02) #a1
   - H, <iso>, 2 spurningar: Annað handtak (Verk i03 #i03) #a4
   <blank line>
   ```

   The person is the writer of the oldest pending question. `, <n> spurningar` only when more than one is pending. When this section or "Svarað síðan síðast" exists the "Ekkert opið verk." early return must not swallow it: treat it like `answers` in the two places that test `answers.length`.
4. **`answerLine`:** when `pendingAsks(action, thread, serviceId)` is not empty the line ends ` #a9, ósvöruð spurning í þræði` and one line per pending question follows it: `  - Spurning, H, <iso>: <oneLine body> #<comment id>`. `answerLine` therefore returns an array of lines and its caller spreads it.
5. **`actionLine`:** a mark after the kind and before the snooze part: `, spurt` when the action waits on Claude, `, Claude svaraði` when `replyOf` is not null. Default mode: `  - Handtak, H, spurt: Senda prófpóst #a1`. `all` mode: `  - Handtak, H, spurt, frestað til 2026-12-20: ...`.
6. **`mineText`:**
   - an `ask` line: `<n>. Spurt í handtaki: <action title> #<action id>`, then the `   Spjald: ...` line, then one line per pending question, `   H, <iso>: <oneLine body> #<comment id>`.
   - an `action` line with `reply`: after the body and advice lines, `   Claude svaraði <iso>: <oneLine reply body>`.
   - after the numbered list (and also when the list is empty, after `Ekkert bíður.` and its blank line), when `mineAsked(boardOf(data), userId)` is not empty: `## Spurt, bíður Claude (<n>)`, then one line each, `- <action title> #<action id>, <card title> #<item id>`, with `, frestað til <snoozed_until>` appended when the action is snoozed on `today`, then a blank line.

- [ ] **Step 1: Write the failing tests** in `format.test.mjs`, a new block `describe('questions in pull', ...)` with its own small board: `i02` waiting on `u-h` with `a1` (title `Senda prófpóst`, owner `u-h`) and `a4` (title `Annað`, owner `u-h`, `snoozed_until: '2026-12-20'`); `i03` waiting on `u-h` with `a5` (title `Þriðja`, owner `u-h`). Comments: `c1` by `u-h` on `a1`, asks, minute `01`, body `Úr hallo@?`; `c5` by `u-h` on `a5`, asks, minute `02`; `c6` by `u-c` on `a5`, `reply_to: 'c5'`, minute `03`, body `Já, úr hallo@.`. Assert:

  - "an asked card moves under Bíður Claude with the mark": `statusMarkdown(data, participants, { today: TODAY })` contains, in this order, the lines `## Spurt í handtökum`, `- H, 2026-12-07T10:01:00.000Z: Senda prófpóst (Verk i02 #i02) #a1`, `## Bíður Claude`, `- [gold] Verk i02, Bíður, bíður C, spurt í handtaki, 2026-10-30T10:00:00.000Z #i02`, `  - Handtak, H, spurt: Senda prófpóst #a1`, `  - (1 frestað handtak)`, `## Bíður Heimis`, `- [lilac] Verk i03, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i03`, `  - Handtak, H, Claude svaraði: Þriðja #a5`. Assert the order with `indexOf` on each line being greater than the one before.
  - "all mode keeps the marks beside the snooze": with `all: true` and `a1` given `snoozed_until: '2026-12-20'`, the output contains `  - Handtak, H, spurt, frestað til 2026-12-20: Senda prófpóst #a1`.
  - "two pending questions are counted": a second ask `c2` on `a1` at minute `04`: the section line is `- H, 2026-12-07T10:01:00.000Z, 2 spurningar: Senda prófpóst (Verk i02 #i02) #a1`.
  - "an answer with an unanswered question prints the question": `a1` closed by `u-h` (`done_at: '2026-12-07T12:00:00+00:00'`, `done_by: 'u-h'`, `handled_at: null`): under `## Svarað síðan síðast` the output has a line that ends `#a1, ósvöruð spurning í þræði` followed by `  - Spurning, H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1`, and there is no `## Spurt í handtökum` section.
  - "a board with only an asked card prints the section and the group": a board whose only card is `i02` with `a1` and `c1` prints `## Spurt í handtökum` and `## Bíður Claude`, and never `Ekkert opið verk.`.
  - "pull --for the owner: the asked action is in the footer, the answered one carries the reply": `mineText(data, participants, 'u-h', TODAY)` equals

    ```js
    [
      '# Hjá Heimi núna (1)',
      '',
      '1. Gera: Þriðja #a5',
      '   Spjald: Verk i03 #i03',
      '   Claude svaraði 2026-12-07T10:03:00.000Z: Já, úr hallo@.',
      '',
      '## Spurt, bíður Claude (1)',
      '- Senda prófpóst #a1, Verk i02 #i02',
      '',
    ].join('\n')
    ```

  - "pull --for the service user: the ask line": `mineText(data, participants, 'u-c', TODAY)` equals

    ```js
    [
      '# Hjá Claude núna (1)',
      '',
      '1. Spurt í handtaki: Senda prófpóst #a1',
      '   Spjald: Verk i02 #i02',
      '   H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1',
      '',
    ].join('\n')
    ```

  - "the footer shows without lines, and names a snooze": a board where the only action of `u-h` is asked and snoozed to `2026-12-20`: the text is `# Hjá Heimi núna (0)`, blank, `Ekkert bíður.`, blank, `## Spurt, bíður Claude (1)`, `- Senda prófpóst #a1, Verk i02 #i02, frestað til 2026-12-20`, blank.

  If the first expected `mineText` differs from what the code prints in the first line of an action entry (the label before the title), keep the label the existing code prints for a `check` action and fix the expectation, nothing else.

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/format.test.mjs`.

- [ ] **Step 3: Implement the six outputs** in `format.mjs`. `statusMarkdown` computes `serviceId`, `threads = threadsByAction(data.comments ?? [])` and `const u = unanswered(data)` once and passes `threads` and `serviceId` down to `subLines`, `actionLine` and `answerLine` as trailing parameters. `mineText` uses the `asks` and `reply` that `mineNow` already put on the lines, and `mineAsked` for the footer; it computes nothing from the thread itself. The existing tests of `statusMarkdown` and `mineText` must pass unchanged.

- [ ] **Step 4: Run.** `npx vitest run cli` and `npm run build`. Expected: all green.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): questions and answers marked in pull and pull --for"`

---

### Task 4: The mirror

**Files:**
- Modify: `cli/lib/mirror.mjs` (`actionBlock`, `closedLine`, `renderItemMd`, `renderSagaMd`, `itemTargets`), `cli/lib/mirror.test.mjs`

**Interfaces:**
- Consumes: `threadsByAction`, `askOf`, `pendingAsks`, `serviceIdOf` from `thread.mjs`.
- Produces: `renderSagaMd(item, plans, actions, rulings, participants, extra = {})` where `extra.comments` is the board's comments; `renderItemMd` reads `extra.comments` as today.

The outputs, verbatim:

1. **`## Spjall` in `item.md`** lists only comments with `item_id` the item and no `action_id`.
2. **An open action block in `item.md`:** when the action waits on Claude, a meta line `- Spurt: bíður svars Claude` directly after the `- Frestað til:` line (or where that line would be). After the text, advice and payload lines, when the thread is not empty:

   ```
   Spjall í handtakinu:

   - 2026-12-07T10:01:00.000Z Heimir (H) (spurning) #c1: Úr hallo@ eða mínu eigin?
   - 2026-12-07T10:03:00.000Z Claude (C): Úr hallo@.
     Önnur lína svarsins.
   <blank line>
   ```

   A line is `- <iso> <person>` then ` (spurning) #<comment id>` when the message has `asks` and was not written by the service user, then `: ` and the first line of `multiLine(body)`; the other lines of the body follow, each indented two spaces, an empty one left empty, exactly as `## Spjall` prints a multi line message today. The id is printed on questions because `comment reply --to` takes it.
3. **A closed action block in `saga.md`:** the same "Spjall í handtakinu:" block, no `- Spurt:` line.
4. **The closed line in `item.md`:** when `pendingAsks` of the closed action is not empty and the action is unhandled, the mark `, ósvöruð spurning í þræði` directly after `, óunnið`.

- [ ] **Step 1: Write the failing tests** in `mirror.test.mjs`, in the style of the file's tests of `## Spjall` (around line 440) and of `renderSagaMd` (around line 557), with the file's own factories:

  - "Spjall leaves out action messages": one card comment and one comment with `action_id`; the `## Spjall` section has one line and the body of the action message is not in it.
  - "an open action prints its thread and the Spurt line": the block of the action contains `- Spurt: bíður svars Claude`, `Spjall í handtakinu:`, and the two message lines of the example above, the question line carrying ` (spurning) #c1`.
  - "an answered action has the thread but no Spurt line".
  - "a multi line message is indented like the card chat": the second body line is `  Önnur lína svarsins.`.
  - "saga.md carries the thread of a closed action": `renderSagaMd(item, plans, actions, rulings, participants, { comments })` contains `Spjall í handtakinu:` and the message line; with no `extra` it renders as before (call it with five arguments and expect no throw and no thread).
  - "the closed line marks an unanswered question": `, óunnið, ósvöruð spurning í þræði: ` is in the line of an unhandled closed action with a pending question, and not in the line of a handled one.
  - "an action without a thread renders exactly as before": the existing action block tests pass unchanged.

- [ ] **Step 2: Run to see them fail.** `npx vitest run cli/lib/mirror.test.mjs`.

- [ ] **Step 3: Implement** in `mirror.mjs`. `actionBlock(a, participants, withPayload, today, thread = [], serviceId = null)`; `closedLine(a, participants, thread = [], serviceId = null)`. `renderItemMd` and `renderSagaMd` build `threadsByAction(extra.comments ?? [])` and `serviceIdOf(participants)` once and pass each action its thread. `itemTargets` passes `{ comments: data.comments ?? [] }` to `renderSagaMd`. One shared local function prints the thread block for both files.

- [ ] **Step 4: Run.** `npx vitest run cli` and `npm run build`, then `node cli/huginn.mjs sync --project metta --out <a temp folder> --dry-run`. Expected: green, and the dry run ends without an error.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): the thread of an action in item.md and saga.md"`

---

### Task 5: Docs

**Files:**
- Modify: `cli/README.md`, `CLAUDE.md`
- Create: `docs/progress/27-spjall-e2.md`

- [ ] **Step 1: `cli/README.md`.**
  a) In the table "Skipanir", after the `huginn pull --brief` row, add:

  ```markdown
  | `huginn pull --unanswered` | Aðeins það sem bíður svars Claude: spurningar í handtökum (handtak með ósvaraða spurningu í þræðinum) og opin spjöld þar sem nýjustu skilaboðin í spjallinu eru frá manneskju. Prentar `Ósvarað: ekkert.` þegar ekkert bíður. Með `--json`: `{ asks: [{ item_id, item_title, action_id, action_title, questions }], chat: [{ item_id, item_title, comment }] }`. Fer ekki með `--brief`, `--since`, `--for` eða `--all` |
  ```

  b) In the `huginn pull --brief` row, replace the example line with `Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 1 bíða Árna, 0 bíða Heimis` and add after the sentence about the bracket: `Sviginn ber allt að þrennt, hvert aðeins þegar talan er yfir núll: óunnin svör, spurt (handtök sem bíða svars Claude, þau eru talin í tölunni fyrir framan) og ósvarað spjall á spjöldum. Með --json hefur færsla þjónustunotandans líka asks og chat.`
  c) In the table "Skrifskipanir", after the row of `comment add` (add that row too if the table lacks it, with the example `huginn comment add 1a2b3c4d --body "Svar í spjalli spjaldsins"`), add:

  ```markdown
  | `comment reply <aid>` | `huginn comment reply 5e6f7a8b --to 9f8e7d6c --body "Úr hallo@, því ..."` (skilaboð í þráð handtaks; `--to` er auðkenni yngstu spurningarinnar sem lotan las og er skylda á meðan handtakið bíður svars; án spurningar er þetta venjuleg lína í þræðinum) |
  ```

  d) In "Staðan sem markdown", after the sentence about "Svarað síðan síðast", add: `Þar á eftir kemur "Spurt í handtökum" þegar handtak bíður svars Claude. Handtak sem bíður svars ber merkið spurt, handtak sem Claude hefur svarað ber Claude svaraði, og spjald þar sem allt sem eigandinn getur gert bíður svars er talið undir Bíður Claude með merkinu spurt í handtaki.`
  e) In "Spegill", in the `item.md` bullet, after the sentence that lists what an open action carries, add: `Opið handtak sem bíður svars ber línuna Spurt, og þráður handtaksins fylgir undir "Spjall í handtakinu" (spurning er merkt og ber auðkenni sitt). Spjall spjaldsins sleppir skilaboðum í handtökum.` In the `saga.md` bullet add: `Þráður lokins handtaks fylgir því.`

- [ ] **Step 2: `CLAUDE.md`.** In "Current state", after the Spjall E1 bullet:

  ```markdown
  - Spjall E2 (2026-12): the CLI for chat in an action, no migration. `huginn comment reply <aid> --to <cid>` answers inside an action and refuses without `--to` while a question is pending; `huginn pull --unanswered` prints only what waits on Claude (questions in actions and card chat whose newest message is from a person); `pull --brief` carries `spurt` and `ósvarað spjall` in the bracket; `pull`, `pull --for`, `item.md` and `saga.md` show the thread and the marks. See `docs/progress/27-spjall-e2.md`.
  ```

  Add `docs/progress/27-spjall-e2.md` to the sentence that starts "Open items are listed in".

- [ ] **Step 3: `docs/progress/27-spjall-e2.md`**, in the shape of `docs/progress/23-nuna-a2.md`: what was built, the outputs of the live commands of Tasks 1 and 2, reviews (filled in by the controller), what Heimir checks (nothing: nothing visible on the web), open items.

- [ ] **Step 4: Commit.** `git commit -am "docs(vinnubord): spjall E2, the CLI for chat in an action"` after `git add docs/progress/27-spjall-e2.md`.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`, then remove the worktree and delete the branch.

The mirror changes shape for every card with an action thread (none yet) and `STATUS.md` may change: run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), then `npm run check:escapes` there, commit `docs/huginn` with `docs(huginn): sync after spjall E2` and push its main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `node cli/huginn.mjs plan set <plan id> --project metta --status building`.
- After the merge: `node cli/huginn.mjs file add 03a9bf9a docs/progress/27-spjall-e2.md --project metta --repo-path docs/progress/27-spjall-e2.md --note "Spjall E2: CLI, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the section "Næsta plan" of `docs/superpowers/plans/2026-12-07-spjall-prompts.md`.
- If the build changed a command name, a flag or an output line that plan G quotes (`comment reply`, `--to`, `pull --unanswered`, the bracket of `pull --brief`), say so in the card summary: plan G copies them into the skill.
