# Óskir J3: "Hjá þér núna" with stamps, a filter, a sort and a fold. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every line of "Hjá þér núna" starts its grey line with its stamp, a card line gets a stamp and says who the card waited on, every stamp of the web reads an Icelandic month, and the open list can be filtered, sorted and folded, with the three choices remembered per browser.

**Architecture:** Three layers. `formatDate` in `dateUtils.ts` writes the Icelandic day itself from its own list of month names, which fixes every stamp of the web at once. `mineNow` gives a card line the card's `updated_at` as its stamp, in the web rule and in its CLI copy, so the stamp that is shown and the order of the lines are one value. Everything that is only how the web shows the list (filter, sort, counts, the stored choices, the returned wait) lives in a new pure file, `lib/mineView.ts`, with no CLI copy; `MinePanel` reads it through a small hook and hands the shown lines to the readers, so "Næsta handtak" follows the list.

**Tech Stack:** React 19, TypeScript, react-i18next, plain CSS with `--hg-*` tokens, vitest, the Node CLI (one line of a rule copy).

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, sections 5.4 and 5.5. Huginn card `03a9bf9a` on the board `metta`. Plan J3 of six. **J3 can be built at any time, also beside the other J plans, in its own session:** it has no migration and no CLI command change, and it touches none of the files the chain J1, J2, J5 owns. Every J plan adds keys to `en.json` and `is.json`; those are additions, which a rebase merges.

## Global Constraints

- No migration, no CLI command change, no new write. The only database writes of this plan are the scratch cards of the walk (Task 5).
- Never change `src/vinnubord/components/panel/ActionReader.tsx`, `ActionThread.tsx`, `src/vinnubord/hooks/useBoardData.ts` or an existing function in `src/vinnubord/lib/api.ts`: plans J1, J2 and J5 own them and may be in build at the same time. If a task seems to need one of them, stop and report BLOCKED.
- `mineNow` is one rule in two places: `src/vinnubord/lib/mine.ts` and `cli/lib/mine.mjs` change in the same task, and `cli/lib/parity.test.mjs` proves they agree. `src/vinnubord/lib/mineView.ts` is web only and gets no CLI copy.
- The number on the top bar button and the count in the head of the list are `mineNow(...).length`. No filter, sort or fold changes them.
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here (keys in `is.json` are in alphabetical order), commit both. The ten new keys are hand written Icelandic and must not be retranslated.
- New CSS values are `--hg-*` tokens in the `/* ---------- Mine list ---------- */` block; rules read only tokens. No coloured left rail and no tinted bordered box anywhere. Touch targets are at least `--hg-touch`.
- Pure logic lives in `src/vinnubord/lib/` (the date rule in `src/shared/lib/dateUtils.ts`, where it is today) with a vitest file beside it, tests first. Test files import from `vitest` explicitly.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j3 -b oskir-j3` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json` from the main checkout (the cache is gitignored; without it a translate run retranslates all 476 keys and loses every hand written Icelandic string). Never switch the branch of the main checkout.
- Browser verification is on the worktree's own preview, signed in as the smoke user (the Claude service user), on scratch cards made for the walk and dropped at its end, never deleted. Never answer, snooze or move a real action or card of Heimir, Árni or the service user.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Icelandic month names | `src/shared/lib/dateUtils.ts`, `dateUtils.test.ts` | S |
| 2. The stamp of a card line | `src/vinnubord/lib/mine.ts`, `mine.test.ts`, `cli/lib/mine.mjs`, `cli/lib/parity.test.mjs`, `cli/lib/format.test.mjs` | S |
| 3. The rules of the shown list | `src/vinnubord/lib/mineView.ts` (new), `mineView.test.ts` (new) | S |
| 4. The panel | `src/vinnubord/hooks/useMinePrefs.ts` (new), `src/vinnubord/components/MinePanel.tsx`, `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | M |
| 5. The walk and docs | `CLAUDE.md`, `docs/progress/NN-oskir-j3.md` (new) | S |

No task is L. Task 2 counts five files, but it is one line of one rule written twice with the tests that bind the two copies.

Full profile, not the small one: `dateUtils.ts` feeds every stamp of the web and `mineNow` is a shared rule with a CLI copy. A review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 to 4 on Sonnet (the tests, the code that decides something, the markup, the CSS and the strings are in the plan), Task 5 on Opus (it walks the preview). Reviews of Tasks 1 to 4 on Opus.

## Review Focus

1. A stored filter that matches nothing (Spjöld chosen, then the last card line leaves) must not read as an empty list: the row with the three counts stays and the group says "Ekkert fellur undir þessa síu.", while "Ekkert bíður þín núna." shows only when nothing waits at all. Test: `mineView.test.ts` "a filter can leave nothing while the counts still tell" (Task 3), and the walk, Task 5 Step 1 item 9.
2. Whatever sits in `hg.mine.<projectId>` (an older shape, text that is not json, a filter name that no longer exists) must give the defaults field by field, never a broken panel. Test: `mineView.test.ts` "parseMinePrefs falls back field by field" (Task 3).
3. "Næsta handtak" must walk only what the list shows: a reader opened from a folded group while the filter is Spjöld ends on "Til baka í listann". Test: the walk, Task 5 Step 1 items 7 and 8.
4. An action Claude has answered must stay first under "Nýjast fyrst" and under the filter Handtök. The smoke user cannot produce such a line, so only this test and Heimir see it. Test: `mineView.test.ts` "answered lines stay first in both sorts" (Task 3).
5. A wait that ended in mars, maí, júní or júlí (months `snoozeDay` writes without a period) must end in exactly one period, and "4. des." must not end in two. Test: `mineView.test.ts` "waitedOn drops the period of the day" (Task 3).

---

### Task 1: Icelandic month names

**Files:**
- Modify: `src/shared/lib/dateUtils.ts`, `src/shared/lib/dateUtils.test.ts`

**Interfaces:**
- Produces: no new export. `formatStamp`, `formatStampShort` and `formatDay` write an older day as "3. nóvember", and "3. nóvember 2025" in another year, when the language is Icelandic, without asking `Intl` for a month. English is unchanged.

- [ ] **Step 1: Write the failing tests.** In `dateUtils.test.ts`, import `formatDay` too, and add this helper above the `describe` blocks:

```ts
// Records the options of every Intl.DateTimeFormat built while it is installed.
function recordFormats(): { seen: (Intl.DateTimeFormatOptions | undefined)[]; restore: () => void } {
  const Real = Intl.DateTimeFormat
  const seen: (Intl.DateTimeFormatOptions | undefined)[] = []
  class Recording extends Real {
    constructor(locales?: string | string[], options?: Intl.DateTimeFormatOptions) {
      super(locales, options)
      seen.push(options)
    }
  }
  Intl.DateTimeFormat = Recording as typeof Intl.DateTimeFormat
  return {
    seen,
    restore: () => {
      Intl.DateTimeFormat = Real
    },
  }
}
```

  In `describe('stamps in Icelandic', ...)`, with `i18nStub.language = 'is'` in each:
  - "the month is not asked of Intl": `const rec = recordFormats()`, then `formatStamp(at(2026, 10, 3, 16, 26), now)` is `'3. nóvember, 16:26'`, then `rec.restore()`, and `rec.seen.some((o) => o !== undefined && 'month' in o)` is `false`. (Node carries Icelandic `Intl` data and Chrome does not, so this is the test that fails before the change.)
  - "every month by its own name": for `m` from 0 to 11 with `['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember']`, `formatStampShort(at(2026, m, 3, 12, 0), new Date(2026, 11, 31, 12, 0))` is `` `3. ${name}` ``.
  - "another year carries the year": `formatStampShort(at(2025, 10, 3, 12, 0), now)` is `'3. nóvember 2025'` and `formatStamp(at(2025, 10, 3, 16, 26), now)` is `'3. nóvember 2025, 16:26'`.
  - "the chat day row reads the same day": `formatDay(at(2026, 10, 3, 9, 0), now)` is `'3. nóvember'`.

  The existing English cases ("November 11", "October 30, 2025") stay as they are and prove English is unchanged.

- [ ] **Step 2: Run to see it fail.** `npx vitest run src/shared/lib/dateUtils.test.ts`. Expected: "the month is not asked of Intl" fails, the rest pass.

- [ ] **Step 3: `dateUtils.ts`.** Above `formatDate`:

```ts
// Chrome has no Icelandic Intl data and writes "November 3" for is-IS, so the
// Icelandic day is written here. The clock is digits and still comes from Intl.
const IS_MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember']
```

  `formatDate(d, now)`: when `activeLocale() === 'is-IS'` it returns `` `${d.getDate()}. ${IS_MONTHS[d.getMonth()]}` ``, followed by a space and `d.getFullYear()` when the year differs from `now`'s; otherwise the `Intl` branch as today. The getters are the local ones, like `Intl` reads the date. `timeAgo` and `formatDueDate` are not changed: nothing calls them.

- [ ] **Step 4: Run.** `npx vitest run src/shared/lib/dateUtils.test.ts` and `npm run build`. Expected: green.

- [ ] **Step 5: Commit.** `git commit -am "feat(vinnubord): Icelandic month names in every stamp, from an own list"`

Verification set: the two commands of Step 4. Nothing else.

---

### Task 2: The stamp of a card line

**Files:**
- Modify: `src/vinnubord/lib/mine.ts`, `src/vinnubord/lib/mine.test.ts`
- Modify: `cli/lib/mine.mjs`, `cli/lib/parity.test.mjs`, `cli/lib/format.test.mjs`

**Interfaces:**
- Produces: a `MineLine` of kind `item` carries `at` = the card's `updated_at`, or its `created_at` when `updated_at` is empty. Nothing else about `mineNow` changes: `byAge` still sorts every line by `at`, so a card line now takes its place by its last move, on the web and in `huginn pull --for`.

- [ ] **Step 1: Write the failing tests** in `mine.test.ts`, in `describe('mineNow', ...)`:
  - Change "a card that waits on me with nothing of mine on it is one item line": the item gets `updated_at: '2026-12-03T09:00:00Z'` and the last assertion becomes `expect(lines[0].at).toBe('2026-12-03T09:00:00Z')`.
  - "a card line falls back to created_at when updated_at is empty": `item({ status: 'waiting', waiting_on: ME, updated_at: '' })` gives one line with `at` `'2026-12-01'`.
  - "a card line sorts by its last move": a board of `item({ id: 'i1', status: 'waiting', waiting_on: ME, created_at: '2026-11-01', updated_at: '2026-12-05T10:00:00Z' })`, `item({ id: 'i2' })` and `action({ id: 'a1', item_id: 'i2', created_at: '2026-12-02' })` gives the kinds `['action', 'item']`; with `updated_at: '2026-11-20T10:00:00Z'` on `i1` it gives `['item', 'action']`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/mine.test.ts`.

- [ ] **Step 3: `mine.ts`.** The push of the card line becomes

```ts
      // The stamp of a card line is the card's last move, the one its panel head shows.
      lines.push({ kind: 'item', item, at: item.updated_at || item.created_at })
```

- [ ] **Step 4: `cli/lib/mine.mjs`.** The same line with the same comment.

- [ ] **Step 5: The CLI tests.**
  - `parity.test.mjs`: the `item` literal of the `boards` loop gains `updated_at: '2026-12-03T10:00:00Z'` after `created_at` (the count stays 1536). After the test "itemSnooze, mineNow and boardToday agree on every board and viewer" add "a card line reads updated_at, then created_at": for `updated_at` of `['2026-12-03T10:00:00Z', '', null, undefined]`, a board with the one item `{ id: 'i', status: 'waiting', waiting_on: ME, snoozed_until: null, snooze_reason: null, waits_for: null, created_at: '2026-12-01T10:00:00Z', updated_at }`, no actions, questions or comments and `participants: PEOPLE`: `cliMine.mineNow(board, ME, TODAY)[0].at` equals `webMine.mineNow(board, ME, TODAY)[0].at` and equals `updated_at || '2026-12-01T10:00:00Z'`.
  - `format.test.mjs`, `describe('mineText', ...)`: `i04` in `mineBoard` gains `updated_at: '2026-11-01T00:00:00+00:00'` beside its `created_at`, so the card line stays third and the expected text does not change.

- [ ] **Step 6: Run.** `npm run test` and `npm run build`. Expected: green. A test that fails only because a card line moved in an order is fixed by giving its item an `updated_at`, never by changing the rule.

- [ ] **Step 7: Commit.** `git commit -am "feat(vinnubord): a card line of the mine list is stamped and ordered by the card's last move"`

Verification set: the two commands of Step 6. Nothing else.

---

### Task 3: The rules of the shown list

**Files:**
- Create: `src/vinnubord/lib/mineView.ts`, `src/vinnubord/lib/mineView.test.ts`

**Interfaces:**
- Consumes: `MineLine` (`lib/mine.ts`, with the card stamp of Task 2), `isSnoozed` and `snoozeDay` (`lib/snooze.ts`), `Item` (`lib/types.ts`).
- Produces, `lib/mineView.ts`:

```ts
export type MineFilter = 'all' | 'actions' | 'cards'
export const MINE_FILTERS: readonly MineFilter[] = ['all', 'actions', 'cards']
export type MineSort = 'oldest' | 'newest'
export const MINE_SORTS: readonly MineSort[] = ['oldest', 'newest']
// open: whether the group "Bíður þín" is unfolded.
export type MinePrefs = { filter: MineFilter; sort: MineSort; open: boolean }
export const DEFAULT_MINE_PREFS: MinePrefs = { filter: 'all', sort: 'oldest', open: true }
export function mineKey(projectId: string): string // `hg.mine.${projectId}`
export function parseMinePrefs(raw: string | null): MinePrefs
export function serializeMinePrefs(p: MinePrefs): string
// What each filter button counts: actions are action, ask and question lines, cards are card lines.
export function mineCounts(lines: MineLine[]): Record<MineFilter, number>
// The open list as shown. lines is what mineNow returned, in its order.
export function mineShown(lines: MineLine[], filter: MineFilter, sort: MineSort): MineLine[]
// A card that is back from a wait on someone outside Huginn: the name, and the
// day as snoozeDay writes it without its closing period. Null for every other card.
export function waitedOn(item: Pick<Item, 'snoozed_until' | 'waits_for'>, today: string): { who: string; day: string } | null
```

- [ ] **Step 1: Write the failing tests** in `mineView.test.ts`, with these factories and lines:

```ts
const item = (id: string, over: Partial<Item> = {}) => ({ id, title: `Verk ${id}`, snoozed_until: null, waits_for: null, ...over }) as Item
const act = (id: string, at: string | null, reply: string | null = null): MineLine => ({
  kind: 'action', item: item('i1'), action: { id } as Action, at,
  reply: reply ? ({ id: `r-${id}`, created_at: reply } as Comment) : null,
})
const que = (id: string, at: string | null): MineLine => ({ kind: 'question', item: item('i1'), question: { id } as Question, at })
const ask = (id: string, at: string | null): MineLine => ({ kind: 'ask', item: item('i1'), action: { id } as Action, asks: [], at })
const card = (id: string, at: string | null): MineLine => ({ kind: 'item', item: item(id), at })
const ids = (lines: MineLine[]) => lines.map((l) => (l.kind === 'item' ? l.item.id : l.kind === 'question' ? l.question.id : l.action.id))

const R1 = act('r1', '2026-11-01T10:00:00+00:00', '2026-12-07T10:09:00+00:00')
const R2 = act('r2', '2026-12-06T10:00:00+00:00', '2026-12-07T10:05:00+00:00')
const A = act('a1', '2026-12-01T10:00:00+00:00')
const Q = que('q1', '2026-12-02T10:00:00+00:00')
const B = act('a2', '2026-12-03T10:00:00+00:00')
const K = ask('k1', '2026-12-04T10:00:00+00:00')
const C1 = card('c1', '2026-12-05T10:00:00+00:00')
const N = act('a9', null)
// The order mineNow gives: answered first, the newest answer first, then oldest first, no stamp last.
const LINES = [R1, R2, A, Q, B, K, C1, N]
```

  The choices:
  - "the key is per project": `mineKey('p1')` is `'hg.mine.p1'`.
  - "nothing stored gives the defaults": `parseMinePrefs(null)` equals `{ filter: 'all', sort: 'oldest', open: true }` and is not the `DEFAULT_MINE_PREFS` object itself.
  - "a stored choice comes back": `parseMinePrefs(serializeMinePrefs({ filter: 'cards', sort: 'newest', open: false }))` equals that object.
  - "parseMinePrefs falls back field by field": `'{"filter":"modules","sort":"newest","open":"no"}'` gives `{ filter: 'all', sort: 'newest', open: true }`; each of `'not json'`, `'null'`, `'[]'` and `'7'` gives the defaults.

  The counts:
  - "counts per filter": `mineCounts(LINES)` equals `{ all: 8, actions: 7, cards: 1 }` and `mineCounts([])` equals `{ all: 0, actions: 0, cards: 0 }`.

  The shown list (`ids(mineShown(LINES, filter, sort))`):
  - "oldest first is the order it was given": `'all', 'oldest'` gives `['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'c1', 'a9']`.
  - "Handtök keeps action, ask and question lines": `'actions', 'oldest'` gives `['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'a9']`.
  - "Spjöld keeps card lines": `'cards', 'oldest'` and `'cards', 'newest'` both give `['c1']`.
  - "newest first turns the rest, a line without a stamp stays last": `'all', 'newest'` gives `['r1', 'r2', 'c1', 'k1', 'a2', 'q1', 'a1', 'a9']`.
  - "answered lines stay first in both sorts": `'actions', 'newest'` gives `['r1', 'r2', 'k1', 'a2', 'q1', 'a1', 'a9']` (r1 before r2 although r2 is the newer action: the order of the answers holds).
  - "lines with the same stamp keep the order given": `ids(mineShown([act('b1', '2026-12-01T10:00:00+00:00'), act('b2', '2026-12-01T10:00:00+00:00')], 'all', 'newest'))` is `['b1', 'b2']`.
  - "a filter can leave nothing while the counts still tell": `mineShown([A, Q], 'cards', 'oldest')` equals `[]` and `mineCounts([A, Q]).all` is `2`.
  - "the lines given are left as they were": after `mineShown(LINES, 'all', 'newest')`, `ids(LINES)` is still `['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'c1', 'a9']`.

  The returned wait (`waitedOn(item('i1', over), today)`):
  - "a card back from an outside wait names who and the day": `{ snoozed_until: '2026-12-04', waits_for: 'Karen hjá Brynju' }` on `'2026-12-07'` gives `{ who: 'Karen hjá Brynju', day: '4. des' }`; the same with `snoozed_until: '2026-12-07'` gives the day `'7. des'`.
  - "waitedOn drops the period of the day": `{ snoozed_until: '2026-03-03', waits_for: 'Karen' }` on `'2026-03-05'` gives the day `'3. mars'`, and the December case above has no period at its end.
  - "the name is trimmed": `waits_for: '  Karen  '` gives `who` `'Karen'`.
  - "every other card is null": a wait that still runs (`snoozed_until: '2026-12-20'` with a name, on `'2026-12-07'`), no name (`waits_for: null`), a blank name (`'   '`), and a name with `snoozed_until: null`.

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/mineView.test.ts`. Expected: the import fails.

- [ ] **Step 3: Implement `mineView.ts`.** `parseMinePrefs` follows `parseListPrefs` in `lib/list.ts`: a copy of the defaults, then each field is taken only when it has the right type and, for `filter` and `sort`, is in its list. The two functions the tests do not fully decide:

```ts
const answered = (l: MineLine) => l.kind === 'action' && l.reply !== null

// Newest stamp first, a line without a stamp last. Ties return 0 and so keep
// the order mineNow gave them (by id): Array.prototype.sort is stable.
function byNewest(a: MineLine, b: MineLine): number {
  if (a.at === b.at) return 0
  if (a.at === null) return 1
  if (b.at === null) return -1
  return a.at < b.at ? 1 : -1
}

// Answered actions stay first in both sorts, in the order mineNow gave them
// (the newest answer first). Only the rest turns.
export function mineShown(lines: MineLine[], filter: MineFilter, sort: MineSort): MineLine[] {
  const kept = filter === 'all' ? [...lines] : lines.filter((l) => (l.kind === 'item') === (filter === 'cards'))
  if (sort === 'oldest') return kept
  return [...kept.filter(answered), ...kept.filter((l) => !answered(l)).sort(byNewest)]
}

export function waitedOn(item: Pick<Item, 'snoozed_until' | 'waits_for'>, today: string): { who: string; day: string } | null {
  const who = (item.waits_for ?? '').trim()
  if (who === '' || item.snoozed_until === null || isSnoozed(item.snoozed_until, today)) return null
  const day = snoozeDay(item.snoozed_until)
  return { who, day: day.endsWith('.') ? day.slice(0, -1) : day }
}
```

  A comment at the top of the file says: how the web shows the list "Hjá þér núna", on top of `mineNow`; the CLI has no copy of this file.

- [ ] **Step 4: Run.** `npx vitest run src/vinnubord/lib/mineView.test.ts` and `npm run build`. Expected: green.

- [ ] **Step 5: Commit.** `git add src/vinnubord/lib/mineView.ts src/vinnubord/lib/mineView.test.ts`, then `git commit -m "feat(vinnubord): filter, sort and stored choices of the mine list as pure rules"`

Verification set: the two commands of Step 4. Nothing else.

---

### Task 4: The panel

**Files:**
- Create: `src/vinnubord/hooks/useMinePrefs.ts`
- Modify: `src/vinnubord/components/MinePanel.tsx`, `src/vinnubord/vinnubord.css`
- Modify: `en.json`, `is.json`

**Interfaces:**
- Consumes: everything Task 3 produces; `MineLine.at` of a card line (Task 2); `formatStampShort` (Task 1); the existing classes `.hg-reader-mode` (a segmented group, the pressed button is `aria-pressed="true"`), `.hg-list-sort` (a pill select), `.hg-sr`, `.hg-details`, `.hg-mine-empty`; the existing key `vinnubord.list.sort` ("Röðun").
- Produces:

```ts
// src/vinnubord/hooks/useMinePrefs.ts
export function useMinePrefs(projectId: string): {
  prefs: MinePrefs
  setFilter: (filter: MineFilter) => void
  setSort: (sort: MineSort) => void
  setOpen: (open: boolean) => void
}
```

  `BoardPage.tsx` and `TopBar.tsx` are not changed: `MinePanel` calls the hook with `data.project.id`, and `mineCount` in `BoardPage` stays `mineNow(...).length`.

- [ ] **Step 1: The strings.** First, before any key is added, `node scripts/translate-is.mjs --dry-run` must print `0 to translate`. If it prints more, the cache copy is missing: copy `src/shared/i18n/locales/.is.cache.json` from the main checkout and run it again. Then add these under `vinnubord.mine` in `en.json` (`filter` and `sorts` are objects), check that the dry run now prints `10 to translate`, run `npm run translate`, and set the Icelandic values in `is.json`:

| Key under `vinnubord.mine` | English | Icelandic (verbatim) |
| --- | --- | --- |
| `moved` | `last moved {{when}}` | `síðast hreyft {{when}}` |
| `itemWaited` | `It waited on {{who}} until {{day}}.` | `Beðið var eftir {{who}} til {{day}}.` |
| `open` | `Waits on you ({{count}})` | `Bíður þín ({{count}})` |
| `filterLabel` | `Filter` | `Sía` |
| `filter.all` | `All ({{count}})` | `Allt ({{count}})` |
| `filter.actions` | `Actions ({{count}})` | `Handtök ({{count}})` |
| `filter.cards` | `Cards ({{count}})` | `Spjöld ({{count}})` |
| `filterEmpty` | `Nothing matches this filter.` | `Ekkert fellur undir þessa síu.` |
| `sorts.oldest` | `Oldest first` | `Elst fyrst` |
| `sorts.newest` | `Newest first` | `Nýjast fyrst` |

  `git diff src/shared/i18n/locales/is.json` shows only these ten keys, and `node scripts/translate-is.mjs --dry-run` prints `0 to translate` again.

- [ ] **Step 2: `useMinePrefs.ts`.** Built like `useCollapsedPacks`: `read(key)` and `write(key, prefs)` wrap `localStorage` with `parseMinePrefs` and `serializeMinePrefs` in try and catch (storage can be blocked; the choice then holds for this page), the state is `{ key, prefs }` with `key = mineKey(projectId)`, a new key during render adopts that project's stored choice before painting, and each setter writes at once from the current prefs and then sets the state, never inside an updater. An empty `projectId` reads the defaults and writes nothing. The comment above the hook: the filter, the sort and the fold of the open group of "Hjá þér núna" for one project in this browser, under `hg.mine.<projectId>`, on every width.

- [ ] **Step 3: Styles.** At the end of the `/* ---------- Mine list ---------- */` token block, after `--hg-radius-mine-badge`:

```css
  --hg-mine-bar-gap: 8px 12px;
  --hg-mine-bar-margin: 0 0 6px;
```

  After the `.hg-mine-empty` rule (the select's font size is not set here on purpose: it keeps the list drawer's sizes, 16 px below 1024 px, which keeps iOS from zooming into the field):

```css
/* The filter and the sort of the open list: one row that wraps on a narrow panel. */
.hg-mine-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--hg-mine-bar-gap); margin: var(--hg-mine-bar-margin); }
/* The sort is as tall as the filter buttons beside it. Two classes, so it wins over the list drawer's own rule further down. */
.hg-mine-bar .hg-list-sort select { height: var(--hg-touch); border-radius: var(--hg-radius-chip); }
```

- [ ] **Step 4: `MinePanel.tsx`.**
  - Imports: `mineCounts`, `mineShown`, `waitedOn`, `MINE_FILTERS`, `MINE_SORTS` and the type `MineSort` from `../lib/mineView`; `useMinePrefs` from `../hooks/useMinePrefs`.
  - After `const lines = mineNow(...)`:

```tsx
  const { prefs, setFilter, setSort, setOpen } = useMinePrefs(data.project.id)
  const counts = mineCounts(lines)
  const shown = mineShown(lines, prefs.filter, prefs.sort)
  // The stamp that opens the grey line, with its separator, or nothing without a stamp.
  const stamp = (key: 'set' | 'moved', at: string | null) => {
    const when = at ? formatStampShort(at) : ''
    return when === '' ? '' : `${t(`vinnubord.mine.${key}`, { when })} · `
  }
```

  - The card line (`l.kind === 'item'`): with `const waited = waitedOn(l.item, day.today)` above its `return`, its `meta` becomes

```tsx
          meta={
            <>
              {stamp('moved', l.at)}
              {waited ? t('vinnubord.mine.itemWaited', waited) : t('vinnubord.mine.itemLineMeta')}
            </>
          }
```

  - Every other line: the `meta` keeps the "Claude svaraði" span first, then the stamp, then the card title:

```tsx
      meta: (
        <>
          {l.kind === 'action' && l.reply?.created_at && (
            <>
              <span className="hg-back-day">
                {t('vinnubord.panel.act.replied', { when: formatStampShort(l.reply.created_at) })}
              </span>
              {' · '}
            </>
          )}
          {stamp('set', l.at)}
          {l.item.title}
        </>
      ),
```

    The comment above it becomes: the replied mark comes first, then the stamp, then the card title, because the meta is clamped to two lines and a long card title would otherwise cut them.
  - The readers follow what is shown: `sequence={shown.flatMap((l) => (l.kind === 'action' ? [l.action.id] : []))}` on `ActionReader`, and `nextOf(shown, openQuestion.id)` in both props of `QuestionReader`. Nothing else about the readers changes.
  - The body. The head is untouched (its count stays `lines.length`). The open list becomes the first folded group, under the row with the filter and the sort; the three other groups follow as they are:

```tsx
        <div className="hg-mine-body hg-pn-body">
          {lines.length > 0 ? (
            <>
              <div className="hg-mine-bar">
                <div className="hg-reader-mode" role="group" aria-label={t('vinnubord.mine.filterLabel')}>
                  {MINE_FILTERS.map((f) => (
                    <button key={f} type="button" aria-pressed={prefs.filter === f} onClick={() => setFilter(f)}>
                      {t(`vinnubord.mine.filter.${f}`, { count: counts[f] })}
                    </button>
                  ))}
                </div>
                <label className="hg-list-sort">
                  <span className="hg-sr">{t('vinnubord.list.sort')}</span>
                  <select value={prefs.sort} onChange={(e) => setSort(e.target.value as MineSort)}>
                    {MINE_SORTS.map((s) => (
                      <option key={s} value={s}>
                        {t(`vinnubord.mine.sorts.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <details
                className="hg-details"
                open={prefs.open}
                onToggle={(e) => {
                  // The browser also fires toggle for a details created open: save only a change.
                  if (e.currentTarget.open !== prefs.open) setOpen(e.currentTarget.open)
                }}
              >
                <summary>{t('vinnubord.mine.open', { count: shown.length })}</summary>
                {shown.length > 0 ? (
                  <ul className="hg-pn-list">{shown.map(row)}</ul>
                ) : (
                  <p className="hg-mine-empty">{t('vinnubord.mine.filterEmpty')}</p>
                )}
              </details>
            </>
          ) : (
            <p className="hg-mine-empty">{t('vinnubord.mine.empty')}</p>
          )}
```

    With no line at all there is no row and no group, only "Ekkert bíður þín núna." as today. The number in "Bíður þín (n)" is the number of lines shown under the filter. The filter and the sort never touch `asked`, `later` and `done`.
  - Extend the comment above the component: the open list is the first folded group, filtered and sorted by the viewer's stored choice (`useMinePrefs`), and the readers walk the shown lines.

- [ ] **Step 5: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 6: Commit.** `git add src/vinnubord/hooks/useMinePrefs.ts`, then `git commit -am "feat(vinnubord): stamps first, a filter, a sort and a fold in Hjá þér núna"`

Verification set: the two commands of Step 5. The browser walk is Task 5. Nothing else.

---

### Task 5: The walk and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/NN-oskir-j3.md` (NN is the next free number in `docs/progress/` at build time, 31 or later)

- [ ] **Step 1: Walk it** on the worktree's preview (`npm run build && npm run preview`, port 4173, or the port vite prints when another worktree holds it), signed in as the smoke user (`HG_SMOKE_EMAIL` and `HG_SMOKE_PASSWORD` in `.env`), at 1440 by 900 and 390 by 844, on `/p/metta`. First run `localStorage.setItem('huginn.lang', 'is')` in the page and reload, so the page is Icelandic. Scratch data, with `node cli/huginn.mjs` from the worktree:
  - `item create --project metta --title "Prófanir: listi eitt" --status waiting --waiting-on C --json`, then on it `action add <id> --project metta --owner C --kind yesno --title "Prófun: já eða nei" --body "Prufuhandtak fyrir göngu J3."` and `action add <id> --project metta --owner C --kind text --title "Prófun: svar" --body "Prufuhandtak fyrir göngu J3."`.
  - `item create --project metta --title "Prófanir: listi tvö" --status waiting --waiting-on C --json` (a card line).
  - `item create --project metta --title "Prófanir: listi þrjú" --status waiting --waiting-on C --json`, then `item snooze <id> --project metta --until <tomorrow as YYYY-MM-DD> --waits-for "Karen hjá Brynju"`, then with the MCP tool `execute_sql` on project `czdjxtsjgughimlazdmu` (confirm the ref with `list_projects` first): `update hg_items set snoozed_until = '<yesterday as YYYY-MM-DD>' where id = '<the full id of this card>'`. The card is now back from an outside wait.

  Then:
  1. Open the list. Under the head stands the row "Allt (n)", "Handtök (h)", "Spjöld (s)" with n = h + s, and the select "Elst fyrst". n equals the number on the top bar button and the head's "n handtök". The group reads "Bíður þín (n)" and is open.
  2. The grey line of each scratch action starts "sett í dag <klukkan> · Prófanir: listi eitt". The line "Prófanir: listi tvö bíður þín" starts "síðast hreyft í dag <klukkan> · Ekkert er skrifað á þig á þessu spjaldi." The line of "listi þrjú" reads "síðast hreyft í dag <klukkan> · Beðið var eftir Karen hjá Brynju til <gærdagurinn, til dæmis 7. des.>" and ends in one period.
  3. Month names, read only: a line of the list older than yesterday reads a day and an Icelandic month ("sett 27. nóvember"), and the head of any card last moved before yesterday reads "Síðast hreyft: <nafn>, 3. desember, 16:26" in that form. No English month name anywhere.
  4. The filter. "Handtök": no line with the chip "Spjald" is left and the group reads "Bíður þín (h)". "Spjöld": only card lines, "Bíður þín (s)". Under both, the number on the top bar button and "n handtök" do not move, and the groups "Frestað" and "Afgreitt síðustu 7 daga" hold the same rows.
  5. The sort, with "Allt". "Nýjast fyrst": the scratch lines (made today) are at the top. "Elst fyrst": they are at the bottom. (A line with "Claude svaraði" stays first in both; the smoke user has none, the unit test of Task 3 covers it.)
  6. Memory. Choose "Handtök" and "Nýjast fyrst", fold "Bíður þín" (the rows hide, the row with the filter stays), reload the page and open the list: all three are as they were left, and `localStorage.getItem('hg.mine.<project id>')` holds `filter`, `sort` and `open`. Unfold the group.
  7. Next. With "Handtök" and "Nýjast fyrst", open the line "Prófun: já eða nei": the bar of the reader reads "Handtak i af h", where i is the place of the line in the shown list. Answer Já: "Næsta handtak" opens the first line of the shown list, the newest one ("Prófun: svar"), not the oldest line of the whole list.
  8. Til baka í listann, choose "Spjöld", unfold "Afgreitt síðustu 7 daga" and open "Prófun: já eða nei" there: the button under the answer is "Til baka í listann", not "Næsta handtak", because no action is in the shown list.
  9. If the two scratch card lines are the only card lines of the smoke user: drop "listi tvö" and "listi þrjú" now, with "Spjöld" still chosen. The row stays and reads "Spjöld (0)", the group reads "Bíður þín (0)" with "Ekkert fellur undir þessa síu.", and "Allt (n)" still shows what waits. If other card lines remain, say in the report that this state was not reached on the preview.
  10. At 390 by 844 the list is a bottom sheet: the row wraps to two rows inside it, nothing is cut or lies over another control, and the three filter buttons and the select are each at least 44 px tall.

  Take a screenshot of the list at each width into `.playwright-mcp/shots/` and name them in the report. Then drop the scratch cards that are still open: `item set <id> --project metta --status dropped --force` for each of the three.

- [ ] **Step 2: `CLAUDE.md`.**
  - "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J3 (2026-12): "Hjá þér núna" with stamps, a filter, a sort and a fold, no migration. Every line of the open list starts its grey line with its stamp ("sett 3. nóvember"; a card line "síðast hreyft 3. desember", the card's `updated_at`), and a card that is back from a wait on an outsider says "Beðið var eftir <nafn> til <dagur>." The open list is a fourth folded group, "Bíður þín (n)", under a row with the filter (Allt, Handtök, Spjöld, each with its count) and the sort (Elst fyrst, Nýjast fyrst); the three choices are kept per browser in `hg.mine.<projectId>`, and "Næsta handtak" walks what the list shows. `formatDate` writes Icelandic month names from its own list, so every stamp of the web reads "3. nóvember" in Chrome too. See `docs/progress/NN-oskir-j3.md`.
  ```

  - Add the progress doc to the sentence that starts "Open items are listed in".
  - "Folder structure": in the `lib/` comment, after `mine (the viewer's lines now, boardToday),` add `mineView (the mine list as the web shows it: filter, sort, the choices per browser, the returned wait; no CLI copy),`; in the `hooks/` comment add `useMinePrefs` after `useListPrefs`.
  - "Design System", at the end of the paragraph that starts "Núna C (2026-12) adds the mine list tokens":

  ```markdown
  Óskir J3 adds `--hg-mine-bar-gap|margin` and `.hg-mine-bar`, the row above the open list that wraps on a narrow panel: its filter is a `.hg-reader-mode` group (the pressed button is `aria-pressed="true"`) and its sort a `.hg-list-sort` select, `--hg-touch` tall there.
  ```

  - "Key Patterns", at the end of the bullet "**"Hjá þér núna" is the fourth panel content.**":

  ```markdown
  The open list is the first folded group, "Bíður þín (n)". `lib/mineView.ts` holds what only the web does with the lines (the CLI has no copy): `mineShown` filters (Handtök are action, ask and question lines, Spjöld are card lines) and sorts (an answered action stays first in both sorts), `mineCounts` feeds the three filter buttons and `waitedOn` reads a card that is back from a wait on an outsider. The filter, the sort and the fold of the open group are per browser (`hg.mine.<projectId>`, `useMinePrefs`); the three other groups are not remembered. The sequence of `ActionReader` and the next line of `QuestionReader` are the shown lines. The number on the top bar button and the count in the head are `mineNow(...).length`, whatever the filter. The stamp of a card line (`at`) is the card's `updated_at`, set in `mineNow` on both sides, so `pull --for` orders card lines by the same clock.
  ```

  - "Key Patterns", in the bullet "**Stamps carry the clock.**", the last sentence (from "Chrome has no Icelandic `Intl` data" to the end) becomes:

  ```markdown
  Chrome has no Icelandic `Intl` data (`supportedLocalesOf(['is-IS'])` is empty, measured 2026-11-13), so in Icelandic `formatDate` writes the day and the month itself from `IS_MONTHS` ("3. nóvember", "3. nóvember 2025" in another year) and never asks `Intl` for a month. English still goes through `Intl`, and so does the clock, which is digits.
  ```

  - "Key Patterns", in the bullet "**An action is read and answered in its reader.**", the list of hand written strings: `` `vinnubord.mine.asked`, `askedSet` and `lead` `` becomes `` `vinnubord.mine.asked`, `askedSet`, `lead`, `moved`, `itemWaited`, `open`, `filterLabel`, `filterEmpty` and the `filter` and `sorts` words ``.

- [ ] **Step 3: `docs/progress/NN-oskir-j3.md`**, in the shape of `docs/progress/30-bid-h1.md`: what was built, the reviews, the rulings, the walk with its ten items, the vitest count the last `npm run test` printed. "What Heimir checks": (1) on huginn.pro in his own Chrome every stamp reads an Icelandic month, in the list and in the head of a card; (2) the filter, the sort and the folded group are as he left them after a reload, on the computer and on the phone; (3) an action Claude has answered stays first under "Nýjast fyrst"; (4) a card that came back from "Bíður utanaðkomandi" says who it waited on and until when. "Open": rows under "Afgreitt síðustu 7 daga" carry no stamp; the folds of "Spurt", "Frestað" and "Afgreitt" are not remembered; the row with the filter scrolls away with the list; a line the service user gets from a question in an action still reads "sett", not "spurt"; whether the list itself was open is still not remembered (open item 2 of `25-nuna-c.md`).

- [ ] **Step 4: Commit.** `git add docs/progress/NN-oskir-j3.md`, then `git commit -am "docs(vinnubord): óskir J3, stamps, filter, sort and fold in Hjá þér núna"`

Verification set: the walk of Step 1. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main` (another J plan may have landed: a conflict in `en.json` or `is.json` is two additions, keep both, and keep the keys of `is.json` in alphabetical order), `npm run test`, `npm run build`, `git push origin HEAD:main`. There is no migration.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's cache. Do not copy the file over it: another J plan built at the same time adds its own entries, and a copy would drop them.

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/oskir-j3/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main. After Vercel has deployed, open huginn.pro as the smoke user and confirm, read only, the row with the filter and one stamp with an Icelandic month.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/NN-oskir-j3.md --project metta --repo-path docs/progress/NN-oskir-j3.md --note "Óskir J3: hvað var byggt í Hjá þér núna og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the file `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
