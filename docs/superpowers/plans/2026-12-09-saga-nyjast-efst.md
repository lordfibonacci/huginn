# Saga nýjast efst Implementation Plan

> **For agentic workers:** this is a small task (see Size). One implementer builds Task 1, one Opus review covers it, the docs task follows the review. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Saga tab of a card reads newest first and shows the newest 15 entries, with "Sjá fleiri (n eldri)" adding 15 older ones per press.

**Architecture:** Only the drawing is cut. `itemHistory` in `lib/history.ts` returns the timeline newest first, the pure `historyWindow` cuts it, and `HistoryTab` holds how many show in `useState`. No database, hook or API change.

**Tech Stack:** React 19, TypeScript, vitest, i18next, plain CSS with `--hg-*` tokens.

**Spec:** `docs/superpowers/specs/2026-12-09-saga-nyjast-efst-design.md`

## Size

| Task | Files | Size |
|------|-------|------|
| 1. The order, the cut, the button | `src/vinnubord/lib/history.ts`, `src/vinnubord/lib/history.test.ts`, `src/vinnubord/components/panel/HistoryTab.tsx`, `src/vinnubord/vinnubord.css`, `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/is.json` | S |
| 2. Docs | `docs/progress/39-saga-nyjast-efst.md`, `CLAUDE.md` | S |

Small task profile: four code files and two locale files with one key each, about 80 changed lines, no migration, no auth or tenant change, `HistoryTab` is used by one panel on one route, one verification set.

## Global Constraints

- No em dashes and no hyphen dashes as punctuation, in code comments, copy and docs. Commas, periods, colons.
- Every CSS value is a `--hg-*` token. This plan adds no token.
- Icelandic copy exactly: `Sjá fleiri ({{count}} eldri)`. English exactly: `Show more ({{count}} older)`.
- `mergeItemEvents` is not touched: it stays oldest first.
- Commit prefix and scope: `feat(vinnubord): ...`, `docs(vinnubord): ...`, with the trailer `Co-Authored-By:` naming the model that wrote the commit.
- Work on the branch `saga-nyjast-efst`. Do not push and do not merge: the controller does both.
- `docs/huginn/` is untracked on purpose. Never add it.

## Review Focus

1. Exactly 15 entries: the whole history shows and there is no button (test in Task 1).
2. A history shorter than a page, and an empty one: no button, the empty line as before (test in Task 1 for the cut; the empty line is untouched code).
3. A press count past the end (shown 45 of 40): everything shows once, `rest` is 0, never negative (test in Task 1).
4. Entries inside one millisecond and entries with no time: the mirror of the old order, missing times last (test in Task 1).
5. A failed read of the card's events: the "partial" line with "Reyna aftur" still shows above the list, and the button under it works on what the board has. No test, read the code.

---

### Task 1: The order, the cut, the button

**Files:**
- Modify: `src/vinnubord/lib/history.ts`
- Modify: `src/vinnubord/lib/history.test.ts`
- Modify: `src/vinnubord/components/panel/HistoryTab.tsx`
- Modify: `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`
- Modify: `src/shared/i18n/locales/is.json`

**Interfaces:**
- Produces: `HISTORY_PAGE: 15`, `historyWindow(entries: HistoryEntry[], shown: number): { visible: HistoryEntry[]; rest: number }`, and `itemHistory` now newest first.

**Verification set (nothing else needs checking by the implementer):** `npx vitest run src/vinnubord/lib/history.test.ts`, `npm run test`, `npm run build`, and the walk in Step 8: the route `/p/metta` on the local preview at 1366 by 900 as the smoke user.

- [ ] **Step 1: Change the tests in `src/vinnubord/lib/history.test.ts`**

Change the import on line 3 to:

```ts
import { HISTORY_PAGE, commentLine, describeEvent, historyWindow, itemHistory, mergeItemEvents } from './history'
```

Replace the whole `describe('itemHistory', ...)` block with:

```ts
describe('itemHistory', () => {
  it('merges events and comments of one item, newest first', () => {
    const events = [ev('e2', '2026-10-31T12:00:00Z', 'item.status'), ev('e1', '2026-10-31T10:00:00Z', 'item.created')]
    const comments = [cm('c1', '2026-10-31T11:00:00Z', 'hæ')]
    const out = itemHistory(events, comments, 'i1')
    expect(out.map((e) => e.id)).toEqual(['e2', 'c1', 'e1'])
    expect(out[1]).toMatchObject({ type: 'comment', actor: 'u2' })
    expect(out[0]).toMatchObject({ type: 'event', actor: 'u1' })
  })

  it('leaves out other items and comment.added events, the comment itself shows', () => {
    const events = [
      ev('e1', '2026-10-31T10:00:00Z', 'item.created'),
      ev('e2', '2026-10-31T11:00:00Z', 'comment.added'),
      ev('e3', '2026-10-31T11:00:00Z', 'item.created', {}, 'other'),
    ]
    const comments = [cm('c1', '2026-10-31T11:00:00Z', 'hæ'), cm('c2', '2026-10-31T11:00:00Z', 'x', 'other')]
    expect(itemHistory(events, comments, 'i1').map((e) => e.id)).toEqual(['c1', 'e1'])
  })

  it('mirrors the input order on equal times and puts missing times last', () => {
    const events = [ev('e1', '2026-10-31T10:00:00Z', 'a'), ev('e2', '2026-10-31T10:00:00Z', 'b'), ev('e0', null, 'c')]
    expect(itemHistory(events, [], 'i1').map((e) => e.id)).toEqual(['e2', 'e1', 'e0'])
  })
})

describe('historyWindow', () => {
  // 40 events one minute apart, e0 the oldest: itemHistory hands them newest first.
  const forty = itemHistory(
    Array.from({ length: 40 }, (_, i) => ev(`e${i}`, `2026-12-01T10:${String(i).padStart(2, '0')}:00Z`, 'item.updated')),
    [],
    'i1',
  )

  it('shows one page at first, the newest entries, and counts the older ones', () => {
    expect(HISTORY_PAGE).toBe(15)
    const { visible, rest } = historyWindow(forty, HISTORY_PAGE)
    expect(visible.map((e) => e.id)).toEqual(Array.from({ length: 15 }, (_, i) => `e${39 - i}`))
    expect(rest).toBe(25)
  })

  it('adds a page per press and never counts below zero', () => {
    const two = historyWindow(forty, 30)
    expect(two.visible).toHaveLength(30)
    expect(two.rest).toBe(10)
    const all = historyWindow(forty, 45)
    expect(all.visible).toHaveLength(40)
    expect(all.visible[39].id).toBe('e0')
    expect(all.rest).toBe(0)
  })

  it('a history of one page or less shows whole, with nothing behind the button', () => {
    expect(historyWindow(forty.slice(0, 15), HISTORY_PAGE).rest).toBe(0)
    const three = forty.slice(0, 3)
    expect(historyWindow(three, HISTORY_PAGE)).toEqual({ visible: three, rest: 0 })
    expect(historyWindow([], HISTORY_PAGE)).toEqual({ visible: [], rest: 0 })
  })
})
```

- [ ] **Step 2: Run the test file and see it fail**

Run: `npx vitest run src/vinnubord/lib/history.test.ts`
Expected: FAIL. The three `itemHistory` tests fail on the order and the `historyWindow` tests fail because `historyWindow` is not a function. Every `describeEvent`, `commentLine` and `mergeItemEvents` test still passes.

- [ ] **Step 3: Change `src/vinnubord/lib/history.ts`**

Replace the comment on lines 6 and 7:

```ts
// The "Saga" tab: trigger written events and comments of one item in one
// timeline, newest first.
```

Replace the whole `itemHistory` function (from `export function itemHistory` to its closing brace) with:

```ts
// How many entries the Saga tab shows at first, and how many older ones each
// press of "Sjá fleiri" adds.
export const HISTORY_PAGE = 15

export function itemHistory(events: Event[], comments: Comment[], itemId: string): HistoryEntry[] {
  const entries: HistoryEntry[] = [
    // comment.added is left out: the comment itself is in the timeline.
    ...events
      .filter((e) => e.item_id === itemId && e.kind !== 'comment.added')
      .map((e): HistoryEntry => ({ type: 'event', id: e.id, at: e.created_at, actor: e.actor, event: e })),
    ...comments
      .filter((c) => c.item_id === itemId)
      .map((c): HistoryEntry => ({ type: 'comment', id: c.id, at: c.created_at, actor: c.user_id, comment: c })),
  ]
  // Sorted oldest first, then turned around. Array.prototype.sort is stable, so equal
  // times keep the order above before the turn: the result is the exact mirror of the
  // oldest first order, inside one millisecond too, and an entry with no time is last.
  return entries.sort((a, b) => timeOf(a.at) - timeOf(b.at)).reverse()
}

// What the Saga tab draws of a newest first history: the newest `shown` entries, and
// how many older ones are left behind "Sjá fleiri".
export function historyWindow(entries: HistoryEntry[], shown: number): { visible: HistoryEntry[]; rest: number } {
  const visible = entries.slice(0, Math.max(0, shown))
  return { visible, rest: entries.length - visible.length }
}
```

Nothing else in the file changes. `mergeItemEvents` and its comment stay as they are.

- [ ] **Step 4: Run the test file and see it pass**

Run: `npx vitest run src/vinnubord/lib/history.test.ts`
Expected: PASS, every test in the file.

- [ ] **Step 5: The copy**

In `src/shared/i18n/locales/en.json`, under `vinnubord.history`, add a line right after the `"partial": ...` line:

```json
      "more": "Show more ({{count}} older)",
```

Run `npm run translate` (it reads the OpenRouter key from `.env`). Then open `src/shared/i18n/locales/is.json`: under `vinnubord.history` the key `more` must sit between `itemWoken` and `other` and must read exactly:

```json
      "more": "Sjá fleiri ({{count}} eldri)",
```

If the translation reads differently, change it by hand to that text. Run `git diff --stat src/shared/i18n/locales/is.json`: the diff must be that one added line. If translate changed any other key, restore those lines with `git checkout -p` or by hand so that only the new line remains, and say so in the report. If `npm run translate` fails (no key, no network), add the line by hand in that place and say so in the report.

- [ ] **Step 6: Change `src/vinnubord/components/panel/HistoryTab.tsx`**

Replace lines 1 to 6 (the imports) with:

```tsx
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStamp } from '../../../shared/lib/dateUtils'
import type { ItemEventsState } from '../../hooks/useItemEvents'
import { HISTORY_PAGE, commentLine, describeEvent, historyWindow, itemHistory, type HistoryEntry } from '../../lib/history'
import { serviceIdOf } from '../../lib/thread'
import type { Action, Comment, Event, Participant } from '../../lib/types'
```

Replace the comment above `export function HistoryTab` with:

```tsx
// "Saga": events and comments of the item together, newest first, each with
// the actor's short name. The newest HISTORY_PAGE entries show at first and
// "Sjá fleiri" adds HISTORY_PAGE older ones per press; ItemPanel is keyed by the
// item, so another card starts over. Entries by someone else since the viewer
// last opened the item are marked new. events is the card's whole history (its
// own read merged with the board's list); while that read runs, and after it
// failed, it is what the board has.
```

Replace the first two lines of the function body:

```tsx
  const { t } = useTranslation()
  const entries = itemHistory(events, comments, itemId)
```

with:

```tsx
  const { t } = useTranslation()
  const [shown, setShown] = useState(HISTORY_PAGE)
  const entries = itemHistory(events, comments, itemId)
  const { visible, rest } = historyWindow(entries, shown)
```

In the returned JSX change `{entries.map((entry) => {` to `{visible.map((entry) => {`, and add the button between `</ol>` and the closing `</>`:

```tsx
      </ol>
      {rest > 0 && (
        <button type="button" className="hg-btn hg-hist-more" onClick={() => setShown((n) => n + HISTORY_PAGE)}>
          {t('vinnubord.history.more', { count: rest })}
        </button>
      )}
    </>
```

The early returns (`entries.length === 0`) stay as they are and still read `entries`. `lineOf` is not touched.

- [ ] **Step 7: The style**

In `src/vinnubord/vinnubord.css`, right after the `.hg-hist-comment { ... }` rule (it ends with `overflow-wrap: anywhere;` and a closing brace, just above `/* Module panel item rows */`), add:

```css
/* "Sjá fleiri" under the Saga list: centred, one list gap below it. */
.hg-hist-more { display: block; margin: var(--hg-history-gap) auto 0; }
```

- [ ] **Step 8: Verify**

Run: `npm run test`
Expected: every test passes. The count is 1127 before this task and 1130 after (three `historyWindow` tests more, the three `itemHistory` tests changed in place). Report the number the run prints.

Run: `npm run build`
Expected: exits 0.

The walk. Write this file to `.playwright-mcp/saga-check.mjs` (the folder is gitignored, the file is never committed):

```js
// One off walk of the Saga tab on a local preview. Never committed.
import { readFileSync, mkdirSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { chromium } from 'playwright'

const env = dotenv.parse(readFileSync(new URL('../.env', import.meta.url), 'utf8'))
const url = env.VITE_SUPABASE_URL
const ref = new URL(url).hostname.split('.')[0]
const sb = createClient(url, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const auth = await sb.auth.signInWithPassword({ email: env.HG_SMOKE_EMAIL, password: env.HG_SMOKE_PASSWORD })
if (auth.error) {
  console.error('sign in failed:', auth.error.message)
  process.exit(1)
}
const session = JSON.stringify(auth.data.session)
const key = `sb-${ref}-auth-token`
const SITE = process.env.SITE ?? 'http://localhost:4173'
const OUT = '.playwright-mcp/shots'
mkdirSync(OUT, { recursive: true })

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, colorScheme: 'dark' })
await ctx.addInitScript(
  ([k, s]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, s)
    localStorage.setItem('huginn.lang', 'is')
  },
  [key, session],
)
const page = await ctx.newPage()
await page.goto(`${SITE}/p/metta`, { waitUntil: 'networkidle' })
await page.waitForSelector('.hg-card', { timeout: 20000 })
await page.waitForTimeout(2000)

const closePanels = async () => {
  for (let i = 0; i < 5 && (await page.locator('.hg-panel-open').count()); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
  }
}

// The first list row whose card has more than one page of history.
let found = false
for (let i = 0; i < 40 && !found; i++) {
  await closePanels()
  if (!(await page.locator('.hg-list').isVisible())) {
    await page.locator('.hg-list-btn').click()
    await page.waitForTimeout(500)
  }
  const rows = page.locator('.hg-list-row')
  if (i >= (await rows.count())) break
  await rows.nth(i).click()
  await page.waitForTimeout(800)
  await page.locator('.hg-pn-tab', { hasText: 'Saga' }).click()
  await page.waitForTimeout(1500)
  found = (await page.locator('.hg-hist-more').count()) > 0
}
check('a card with more than 15 history entries was found', found)
if (found) {
  const lines = page.locator('.hg-history > li')
  const more = page.locator('.hg-hist-more')
  const stamps = () => page.locator('.hg-history > li .hg-hist-when').allInnerTexts()
  check('15 entries show at first', (await lines.count()) === 15, String(await lines.count()))
  const label = (await more.innerText()).trim()
  const m = /^Sjá fleiri \((\d+) eldri\)$/.exec(label)
  check('the button reads "Sjá fleiri (n eldri)"', m !== null, label)
  const rest = m ? Number(m[1]) : 0
  console.log('first stamps:', (await stamps()).slice(0, 3).join(' | '), '... last shown:', (await stamps()).at(-1))
  await page.screenshot({ path: `${OUT}/saga-1-first.png` })
  await more.click()
  await page.waitForTimeout(300)
  const want = 15 + Math.min(15, rest)
  check('a press adds up to 15 older entries', (await lines.count()) === want, `${await lines.count()} of ${want}`)
  await page.screenshot({ path: `${OUT}/saga-2-more.png` })
  for (let i = 0; i < 40 && (await more.count()); i++) {
    await more.click()
    await page.waitForTimeout(150)
  }
  check('the button is gone when everything shows', (await more.count()) === 0)
  check('every entry shows once', (await lines.count()) === 15 + rest, `${await lines.count()} of ${15 + rest}`)
  const last = (await lines.last().innerText()).trim()
  console.log('oldest entry, now last:', last)
  check('the oldest entry is the creation of the card', last.includes('stofnaði verkið'), last)
  await lines.last().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}/saga-3-all.png` })
  // Another card starts over at one page.
  await closePanels()
  if (!(await page.locator('.hg-list').isVisible())) await page.locator('.hg-list-btn').click()
  await page.waitForTimeout(500)
  await page.locator('.hg-list-row').first().click()
  await page.waitForTimeout(800)
  await page.locator('.hg-pn-tab', { hasText: 'Saga' }).click()
  await page.waitForTimeout(1500)
  check('another card shows at most 15 entries', (await lines.count()) <= 15, String(await lines.count()))
}
await browser.close()
console.log(failed === 0 ? 'ok all' : `FAIL ${failed}`)
process.exit(failed === 0 ? 0 : 1)
```

Start the preview in the background (`npm run preview`, port 4173, it serves the build from the step above), then run `node .playwright-mcp/saga-check.mjs`. Stop the preview when done.
Expected: every line `ok`, the last line `ok all`. Read the three pictures in `.playwright-mcp/shots/` (`saga-1-first.png`, `saga-2-more.png`, `saga-3-all.png`) with the Read tool: the newest stamp is on top, the button is centred under the list with space above it, and nothing overlaps the chat field. Put the printed lines and one sentence per picture in the report.

If the line "the oldest entry is the creation of the card" is the only FAIL, and the printed last entry is plainly the oldest of that card, report it as a concern and go on: an old card can lack the creation event.

- [ ] **Step 9: Commit**

```bash
git add src/vinnubord/lib/history.ts src/vinnubord/lib/history.test.ts src/vinnubord/components/panel/HistoryTab.tsx src/vinnubord/vinnubord.css src/shared/i18n/locales/en.json src/shared/i18n/locales/is.json
git commit -m "feat(vinnubord): the Saga tab reads newest first and shows 15 entries, Sjá fleiri adds more"
```

with the `Co-Authored-By:` trailer of the model that wrote it. `git status --short` must then show only `?? docs/huginn/`.

---

### Task 2: Docs

Runs after the code review and its fix. No review of its own: the final review reads it.

**Files:**
- Create: `docs/progress/39-saga-nyjast-efst.md`
- Modify: `CLAUDE.md`

**Verification set (nothing else needs checking by the implementer):** `git diff --stat` shows the two files only, and `LC_ALL=C.UTF-8 grep -nP "\x{2014}| - " docs/progress/39-saga-nyjast-efst.md` finds no dash used as punctuation.

- [ ] **Step 1: `CLAUDE.md`, Current state.** Add a bullet right after the bullet that starts `- Full sýn og til baka (2026-12):`, with the test count the last `npm run test` printed in place of `<N>`:

```markdown
- Saga nýjast efst (2026-12-09): the Saga tab reads newest first and shows the newest 15 entries, no migration. `itemHistory` in `lib/history.ts` returns the timeline newest first (the exact mirror of the old order), `historyWindow` cuts it to what shows, and "Sjá fleiri (n eldri)" (`.hg-hist-more`) adds `HISTORY_PAGE` (15) older entries per press. Only the drawing is cut: the panel still reads every event of its card once, and `mergeItemEvents` stays oldest first. Another card starts over at 15, because `ItemPanel` is keyed by the item. <N> vitest tests, `npm run build` green.
```

- [ ] **Step 2: `CLAUDE.md`, the list of progress docs** (the paragraph that starts `Open items are listed in`). Change its end from

```markdown
`docs/progress/37-haus-og-nedri-stika.md` and `docs/progress/38-full-syn-og-til-baka.md`.
```

to

```markdown
`docs/progress/37-haus-og-nedri-stika.md`, `docs/progress/38-full-syn-og-til-baka.md` and `docs/progress/39-saga-nyjast-efst.md`.
```

- [ ] **Step 3: `CLAUDE.md`, Design System.** Add a paragraph, with a blank line on each side, right above the line that starts `Brand: raven mark`:

```markdown
Saga nýjast efst (2026-12-09) adds no token: `.hg-hist-more` is the "Sjá fleiri" button under the Saga list (a `.hg-btn`, centred, `--hg-history-gap` below the list).
```

- [ ] **Step 4: `CLAUDE.md`, Key Patterns.** In the bullet that starts `- **A card's history is read when its panel opens.**`, change the sentence

```markdown
The Saga tab and "Fyrri bið" read the merged list, `markRead` still reads `data.events`.
```

to

```markdown
The Saga tab and "Fyrri bið" read the merged list, `markRead` still reads `data.events`. The Saga tab draws it newest first (`itemHistory`) and only the newest `HISTORY_PAGE` (15) entries until "Sjá fleiri" adds more (`historyWindow`); the merged list itself stays oldest first.
```

- [ ] **Step 5: `docs/progress/39-saga-nyjast-efst.md`.** The controller hands over the exact text in the dispatch (what was built with the commit ids, the rulings from the review triage, the lines the walk printed). Write it as given.

- [ ] **Step 6: Commit**

```bash
git add CLAUDE.md docs/progress/39-saga-nyjast-efst.md docs/superpowers/specs/2026-12-09-saga-nyjast-efst-design.md docs/superpowers/plans/2026-12-09-saga-nyjast-efst.md
git commit -m "docs(vinnubord): the Saga tab newest first, what was built"
```

with the `Co-Authored-By:` trailer. If the spec and the plan are already committed, leave them out of `git add`.
