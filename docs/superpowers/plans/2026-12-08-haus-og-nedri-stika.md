# The top bar in two rows and a bottom bar on phones. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every counter of the top bar shows at every width from 1024 px, the project choice lives in the viewer menu, and a phone gets a one row top bar (counters and avatar) with the buttons in a bottom bar.

**Architecture:** The top bar becomes a CSS grid at every width. From 1024 px: row one holds the raven, the project name as text, search, the menus and the buttons, row two the counters. From 768 to 1023 px the two rows it has today, minus the project select. Below 768 px `TopBar` renders only the counters, the search field and the viewer menu, and a new `BottomBar` component, a flex child of `BoardPage` under the board, carries list, mine, new item, search and filters. All state stays in `BoardPage`; the bottom bar gets the same handlers the top bar gets today.

**Tech Stack:** React 19, TypeScript, react-i18next, plain CSS with `--hg-*` tokens, Playwright for one layout check script.

**Spec:** `docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md`. Mockup: https://claude.ai/artifact/65LtoWFvQKi1gEmFfcSX8j. Huginn card `4184105d` on the board `metta`.

## Global Constraints

- No migration, no CLI change, no new write to the database. The check script and the shots are read only.
- Three widths, three layouts, two media queries: `(max-width: 1023px)` (tablet and phone) and `(max-width: 767px)` (phone). The `(max-width: 479px)` block of the top bar is removed by Task 3; no rule of this plan adds a new breakpoint. In React the two are `useMediaQuery('(max-width: 1023px)')` (`narrow`, as today) and `useIsMobile()` from `src/shared/hooks/useIsMobile.ts` (`phone`).
- The look of the counters, their order and their texts do not change. The tablet bar (768 to 1023 px) changes only by losing the project select.
- Every CSS value is a `--hg-*` token on `:root` in `src/vinnubord/vinnubord.css`; rules read only tokens. Touch targets are at least `--hg-touch` (44 px). CSS and markup in this plan are verbatim: transcribe them, do not restyle.
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here (keys in `is.json` are in alphabetical order), commit both.
- Icons are inline SVG, no icon library. No em dashes and no hyphen dashes as punctuation, in code comments too. Commit prefix and scope as in `CLAUDE.md` (`feat(vinnubord): ...`), with a `Co-Authored-By:` trailer.
- Build in a worktree: `git fetch origin`, `git worktree add .superpowers/wt/haus -b haus-og-nedri-stika` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json` from the main checkout (the cache is gitignored; without it a translate run retranslates every key and loses the hand written Icelandic strings). Never switch the branch of the main checkout.
- Browser verification is on the worktree's own preview: `npm run build && npm run preview` (port 4173; if it is taken, `npm run preview -- --port 4181 --strictPort` and pass `SITE=http://localhost:4181`). The scripts sign in as the smoke user (the Claude service user) from `.env`. Never answer, snooze, move or open for writing a real action or card.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left. Read code in large ranges with Read.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. Two rows and the project choice | `scripts/hg-top.mjs` (new), `package.json`, `src/vinnubord/components/TopBar.tsx`, `src/vinnubord/vinnubord.css` | M |
| 2. The bottom bar | `src/vinnubord/components/barIcons.tsx` (new), `src/vinnubord/components/BottomBar.tsx` (new), `src/vinnubord/pages/BoardPage.tsx`, `src/vinnubord/vinnubord.css`, `en.json`, `is.json` | M |
| 3. The phone top bar | `src/vinnubord/components/TopBar.tsx`, `src/vinnubord/vinnubord.css`, `scripts/hg-shots.mjs` | M |
| 4. Shots and docs | `CLAUDE.md`, `docs/progress/37-haus-og-nedri-stika.md` (new), the spec's status line | S |

No task is L. Task 2 counts six files, but two of them are the same two keys in the two locale files. Between Task 2 and Task 3 a phone shows its buttons twice (top and bottom): that is the one state on the branch that is not shippable, and it is why the merge is after Task 4 only.

Full profile, not the small one: `vinnubord.css` and `TopBar` are shared by everything on the board route, there is a new component, and three viewports to verify. A review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 to 3 on Sonnet (the markup, the CSS, the strings and the check script are in the plan), Task 4 on Opus (it reads screenshots and writes docs). Reviews of Tasks 1 to 3 on Opus.

## Review Focus

1. A long project name ("Fasteignasala Austurlands", or longer) at 1024 px with a view chosen: the name ends in an ellipsis and "Nýtt verk" stays on screen. Test: `hg-top.mjs` check `a long project name ends in an ellipsis` (Task 1).
2. Heimir has six or seven counters, the smoke user five. Eight counters must still show whole from 1280 px, and at 1024 px a row that is too long scrolls inside itself, never the page. Test: `hg-top.mjs` check `eight counters` (Task 1).
3. The home indicator of an iPhone: the bottom bar adds `env(safe-area-inset-bottom)` once, and the zoom control, the toast and the list do not add it again above the bar. Test: `hg-top.mjs` check `the safe area is counted once` (Task 2).
4. Turning a tablet or resizing across 768 px with the list open: the bottom bar comes and goes, the list stays open and the button that is now shown says so. Test: `hg-top.mjs` check `the list survives the change of bar` (Task 3).
5. The keyboard of an iPhone opens only when `focus()` runs inside the tap. From the bottom bar the focus goes through `searchRequest`, so every step of it must be a layout effect (Task 3 Step 2). Chromium cannot prove it: `hg-top.mjs` checks only that the field has focus, and Heimir checks the keyboard on his phone (the action in Huginn writes below).

A viewer in one project only sees no "Verkefni" row in the menu. The smoke user is in two projects, so no check covers it: the reviewer of Task 1 reads the condition.

---

### Task 1: Two rows and the project choice

**Files:**
- Create: `scripts/hg-top.mjs`
- Modify: `package.json` (one script line)
- Modify: `src/vinnubord/components/TopBar.tsx`
- Modify: `src/vinnubord/vinnubord.css` (tokens at 513 to 563, rules at 1660 to 1664 and 1712 to 1989)

**Interfaces:**
- Produces: `npm run top:hg [wide|phone|all]`, which prints one line per check (`ok   <width> <name>` or `FAIL <width> <name> <detail>`) and a last line `ok N/N` or `FAIL n/N`, exit code 1 on any failure. Tasks 2 and 3 run its `phone` part.
- Produces: `.hg-proj` is a text span in `.hg-top-a`; `.hg-proj-row` is the label row with the project select in `.hg-viewer-menu`; `.hg-clear` is the last child of `.hg-counts`.

- [ ] **Step 1: Write the check script**

Create `scripts/hg-top.mjs`:

```js
// Layout check of the top bar and the phone bottom bar, against a running
// site. Signs in as the smoke user with the repo .env, like hg-shots.mjs.
// Read only: it opens menus, the list, the mine list and the search field,
// never a card, so it writes nothing, not even a read mark.
// Usage: node scripts/hg-top.mjs [wide|phone|all], SITE=http://localhost:4173
// by default. Prints one line per check and "ok N/N" last; exit code 1 when
// a check fails. Leaves one picture per width in .playwright-mcp/shots/
// (top-<width>.png: the first 200 px from 768 px, the whole screen below).
import { mkdirSync, readFileSync } from 'node:fs'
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
const which = process.argv[2] ?? 'all'
const OUT = '.playwright-mcp/shots'
mkdirSync(OUT, { recursive: true })
const WIDE = [1920, 1536, 1366, 1280, 1100, 1024]
const TABLET = [820, 768]
const PHONE = [480, 390, 360]

let pass = 0
let fail = 0
const check = (w, name, ok, detail = '') => {
  if (ok) pass++
  else fail++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${w} ${name}${ok ? '' : ` ${detail}`}`)
}

async function open(browser, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, hasTouch: w < 1024 })
  await ctx.addInitScript(
    ([k, s]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, s)
      localStorage.setItem('huginn.lang', 'is')
    },
    [key, session],
  )
  const page = await ctx.newPage()
  await page.goto(`${SITE}/p/metta`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.hg-top .hg-count', { timeout: 30000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/top-${w}.png`, clip: { x: 0, y: 0, width: w, height: w < 768 ? 844 : 200 } })
  return { ctx, page }
}

const measure = (page) =>
  page.evaluate(() => {
    const q = (s) => document.querySelector(s)
    const box = (s) => {
      const e = q(s)
      if (!e) return null
      const b = e.getBoundingClientRect()
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }
    }
    const counts = q('.hg-counts')
    return {
      vw: innerWidth,
      vh: innerHeight,
      docW: document.documentElement.scrollWidth,
      top: box('.hg-top'),
      topScrollW: q('.hg-top').scrollWidth,
      a: box('.hg-top-a'),
      counts: box('.hg-counts'),
      countsClient: counts.clientWidth,
      countsScroll: counts.scrollWidth,
      proj: q('.hg-top-a .hg-proj')?.textContent ?? null,
      selectInBar: q('.hg-top-a select') !== null,
      newBtn: box('.hg-new'),
      viewer: box('.hg-viewer'),
      filterBtn: box('.hg-filter-btn'),
      topButtons: document.querySelectorAll('.hg-top .hg-icon-btn, .hg-top .hg-new').length,
      bot: box('.hg-bot'),
      botButtons: [...document.querySelectorAll('.hg-bot button')].map((b) => b.getBoundingClientRect().height),
      zoom: box('.hg-zoom'),
      list: box('.hg-list'),
      panel: box('.hg-panel-open'),
      menu: box('.hg-viewer-menu'),
    }
  })

// The project choice: in the viewer menu, a select on the open project, inside the screen.
async function menuCheck(page, w) {
  await page.locator('.hg-viewer').click()
  await page.waitForSelector('.hg-viewer-menu')
  const m = await measure(page)
  const sel = await page.evaluate(() => {
    const s = document.querySelector('.hg-viewer-menu .hg-proj-row select')
    return s ? { value: s.value, options: s.options.length } : null
  })
  check(w, 'the project choice is in the menu', sel !== null && sel.value === 'metta' && sel.options >= 2 && m.menu.left >= 0 && m.menu.right <= m.vw, JSON.stringify({ sel, menu: m.menu }))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
}

// The mine list in the side panel starts below the bar (from 768 px).
async function panelCheck(page, w) {
  await page.locator('.hg-mine-btn').click()
  await page.waitForSelector('.hg-mine')
  await page.waitForTimeout(500)
  const m = await measure(page)
  check(w, 'the side panel starts below the bar', m.panel !== null && m.panel.top >= m.top.bottom, JSON.stringify({ panel: m.panel?.top, top: m.top.bottom }))
  await page.locator('.hg-mine-btn').click()
  await page.waitForTimeout(400)
}

async function wide(browser, w) {
  const { ctx, page } = await open(browser, w)
  const m = await measure(page)
  check(w, 'the bar is not wider than the screen', m.topScrollW <= m.vw && m.docW <= m.vw && m.newBtn.right <= m.vw, JSON.stringify({ top: m.topScrollW, doc: m.docW, newRight: m.newBtn.right }))
  check(w, 'every counter shows', m.countsScroll <= m.countsClient, `${m.countsScroll} in ${m.countsClient}`)
  check(w, 'two rows', m.counts.top >= m.a.bottom && m.top.height >= 110 && m.top.height <= 124, JSON.stringify({ counts: m.counts.top, a: m.a.bottom, h: m.top.height }))
  check(w, 'the project name is text', m.proj === 'Metta' && !m.selectInBar, JSON.stringify({ proj: m.proj, select: m.selectInBar }))
  check(w, 'no bottom bar', m.bot === null)
  await menuCheck(page, w)
  await panelCheck(page, w)
  // Review Focus 2: eight counters. Clones only, on this page, never clicked.
  await page.evaluate(() => {
    const c = document.querySelector('.hg-counts')
    const pills = c.querySelectorAll('.hg-count')
    for (let i = pills.length; i < 8; i++) c.insertBefore(pills[i % pills.length].cloneNode(true), pills[0])
  })
  const e = await measure(page)
  check(w, 'eight counters', e.docW <= e.vw && e.topScrollW <= e.vw && (w < 1280 || e.countsScroll <= e.countsClient), `${e.countsScroll} in ${e.countsClient}`)
  // Review Focus 1: a long project name.
  await page.evaluate(() => {
    document.querySelector('.hg-top-a .hg-proj').textContent = 'Fasteignasala Austurlands og nágrennis, aðalverkefni ársins'
  })
  const l = await measure(page)
  check(w, 'a long project name ends in an ellipsis', l.topScrollW <= l.vw && l.docW <= l.vw && l.newBtn.right <= l.vw && l.a.right <= l.vw / 2, JSON.stringify({ top: l.topScrollW, newRight: l.newBtn.right, a: l.a.right }))
  await ctx.close()
}

async function tablet(browser, w) {
  const { ctx, page } = await open(browser, w)
  const m = await measure(page)
  check(w, 'the bar is not wider than the screen', m.topScrollW <= m.vw && m.docW <= m.vw && m.newBtn.right <= m.vw, JSON.stringify({ top: m.topScrollW, doc: m.docW }))
  check(w, 'the project name is text', m.proj === 'Metta' && !m.selectInBar, JSON.stringify({ proj: m.proj, select: m.selectInBar }))
  check(w, 'the filter button shows', m.filterBtn !== null && m.filterBtn.width >= 44)
  check(w, 'no bottom bar', m.bot === null)
  await menuCheck(page, w)
  await panelCheck(page, w)
  await ctx.close()
}

async function phone(browser, w) {
  const { ctx, page } = await open(browser, w)
  const m = await measure(page)
  check(w, 'nothing is wider than the screen', m.docW <= m.vw && m.viewer.right <= m.vw, JSON.stringify({ doc: m.docW, viewer: m.viewer.right }))
  check(w, 'the top bar is the counters and the avatar only', m.a === null && m.topButtons === 0 && m.top.height <= 70, JSON.stringify({ a: m.a !== null, buttons: m.topButtons, h: m.top.height }))
  check(w, 'the bottom bar has five buttons at the bottom edge', m.bot !== null && m.botButtons.length === 5 && m.botButtons.every((h) => h >= 44) && Math.abs(m.bot.bottom - m.vh) <= 1 && m.bot.left === 0 && m.bot.right === m.vw, JSON.stringify({ bot: m.bot, buttons: m.botButtons }))
  if (m.bot === null) {
    await ctx.close()
    return
  }
  check(w, 'the zoom control ends above the bottom bar', m.zoom.bottom <= m.bot.top, JSON.stringify({ zoom: m.zoom.bottom, bot: m.bot.top }))
  // Review Focus 3: a home indicator of 34 px, set where env() would set it.
  await page.evaluate(() => document.documentElement.style.setProperty('--hg-safe-bottom', '34px'))
  const s = await measure(page)
  check(w, 'the safe area is counted once', Math.abs(s.bot.height - m.bot.height - 34) <= 1 && Math.abs(s.bot.top - s.zoom.bottom - (m.bot.top - m.zoom.bottom)) <= 1, JSON.stringify({ bar: [m.bot.height, s.bot.height], gap: [m.bot.top - m.zoom.bottom, s.bot.top - s.zoom.bottom] }))
  await page.evaluate(() => document.documentElement.style.removeProperty('--hg-safe-bottom'))
  await page.locator('.hg-bot-list').click()
  await page.waitForSelector('.hg-list')
  await page.waitForTimeout(400)
  const l = await measure(page)
  const listOn = await page.locator('.hg-bot-list').evaluate((el) => el.classList.contains('hg-on'))
  check(w, 'the list ends above the bottom bar', listOn && l.list.bottom <= l.bot.top + 1, JSON.stringify({ on: listOn, list: l.list.bottom, bot: l.bot.top }))
  if (w === 390) {
    // Review Focus 4: the same page grows to a tablet and back.
    await page.setViewportSize({ width: 820, height: 900 })
    await page.waitForTimeout(500)
    const t = await measure(page)
    const topOn = await page.locator('.hg-top .hg-list-btn').evaluate((el) => el.classList.contains('hg-on')).catch(() => false)
    check(w, 'the list survives the change of bar', t.bot === null && t.list !== null && topOn, JSON.stringify({ bot: t.bot !== null, list: t.list !== null, topOn }))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(500)
  }
  await page.locator('.hg-bot-list').click()
  await page.waitForTimeout(300)
  await page.locator('.hg-bot-search').click()
  await page.waitForTimeout(300)
  const focused = await page.evaluate(() => {
    const el = document.activeElement
    const b = el?.getBoundingClientRect()
    return { search: el?.classList.contains('hg-search') ?? false, shown: b ? b.width > 100 && b.bottom <= innerHeight : false }
  })
  check(w, 'search from the bottom bar puts the cursor in the field', focused.search && focused.shown, JSON.stringify(focused))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.locator('.hg-bot-filter').click()
  await page.waitForTimeout(500)
  check(w, 'filters open from the bottom bar', await page.locator('.hg-filter-head').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the mine list opens from the bottom bar', await page.locator('.hg-mine').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  await page.locator('.hg-bot-new').click()
  await page.waitForTimeout(500)
  check(w, 'the new item sheet opens from the bottom bar', await page.locator('.hg-new-head').first().isVisible())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape') // the first one leaves the focused field
  await page.waitForTimeout(400)
  await menuCheck(page, w)
  await ctx.close()
}

const browser = await chromium.launch()
try {
  if (which === 'wide' || which === 'all') {
    for (const w of WIDE) await wide(browser, w)
    for (const w of TABLET) await tablet(browser, w)
  }
  if (which === 'phone' || which === 'all') for (const w of PHONE) await phone(browser, w)
} finally {
  await browser.close()
}
console.log(`${fail === 0 ? 'ok' : 'FAIL'} ${pass}/${pass + fail}`)
process.exit(fail === 0 ? 0 : 1)
```

In `package.json`, after the line `"timing:hg": "node scripts/hg-timing.mjs",` add:

```json
    "top:hg": "node scripts/hg-top.mjs",
```

- [ ] **Step 2: Run it and see it fail**

Run: `npm run build && npm run preview` in the background, then `npm run top:hg wide`.
Expected: `FAIL` on `every counter shows` at 1536 and below, on `two rows` and `the project name is text` at every width, and a crash or FAIL in `the project choice is in the menu` (there is no `.hg-proj-row` yet). If Playwright has no browser: `npx playwright install chromium-headless-shell` once.

- [ ] **Step 3: `TopBar.tsx`**

Seven edits, in file order.

1. In `TopBar()`, delete the line `const navigate = useNavigate()`. The import of `useNavigate` stays, `ViewerMenu` uses it (edit 7).

2. Replace the comment above `export function TopBar` (the nine lines from `// The top bar above the board:` to `// or deselect.`) with:

```tsx
// The top bar above the board. From 1024 px two rows: brand, project name,
// search, package and tag menus, the view menu, then the Hjá þér núna button,
// the Kassi button, the list button, the live dot, participants, the viewer
// menu and "+ Nýtt verk"; the counters (which are the status filter) fill the
// second row, with "Hreinsa" last while a filter is on. Below 1024 px search
// sits behind a magnifier button and the package, tag and view menus behind a
// filter button that opens the filter sheet. The project is chosen in the
// viewer menu. The bar sits outside the board element, so its clicks never
// reach the board's pan or deselect.
```

3. In `.hg-top-a`, replace the whole `{projects.length > 1 ? ( ... ) : ( ... )}` expression (the `label.hg-proj.hg-proj-select` with its select, and the fallback span) with one line:

```tsx
        <span className="hg-proj">{project.name}</span>
```

4. In `.hg-counts`, directly after the closing `})}` of `pills.map`, add:

```tsx
        {!narrow && filter.active && (
          <button type="button" className="hg-clear" onClick={filter.clear}>
            {t('vinnubord.top.clear')}
          </button>
        )}
```

5. In `.hg-top-g`, delete the block `{filter.active && ( <button type="button" className="hg-clear" ...> ... </button> )}`.

6. Replace the `<ViewerMenu ... />` line with:

```tsx
        <ViewerMenu project={project} projects={projects} viewer={viewer} recent={recent} />
```

7. `ViewerMenu`: the props become `{ project, projects, viewer, recent }` typed `{ project: Project; projects: Project[]; viewer: Props['viewer']; recent: Props['recent'] }`. Add `const navigate = useNavigate()` as its first hook after `useTranslation`. Inside it `slug` becomes `project.slug` (the settings link) and `projectId` becomes `project.id` (`markAllRead`). Directly after the closing `</p>` of `.hg-menu-who`, add:

```tsx
          {projects.length > 1 && (
            <label className="hg-menu-row hg-proj-row">
              <span>{t('vinnubord.top.project')}</span>
              <select
                value={project.slug}
                onChange={(e) => {
                  close()
                  navigate(`/p/${e.target.value}`)
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
```

The comment above `ViewerMenu` becomes `// The viewer's own avatar (ruling R4): the project choice, project settings, language and sign out.`

- [ ] **Step 4: `vinnubord.css`, tokens**

In the `/* ---------- Top bar and filter menus ---------- */` token group:

Replace `  --hg-top-h: 64px;` with:

```css
  /* Two rows from 1024 px: the padding twice, two touch high rows, the row gap and the border. */
  --hg-top-pad-y: 10px;
  --hg-top-row-gap: 8px;
  --hg-top-h: calc(2 * var(--hg-top-pad-y) + 2 * var(--hg-touch) + var(--hg-top-row-gap) + 1px);
```

Delete these five lines: `--hg-proj-pad-phone`, `--hg-proj-select-pad`, `--hg-proj-max-w-phone`, `--hg-proj-select-pad-tight`, `--hg-caret-inset`.

After `  --hg-proj-size: 14px;` add:

```css
  /* The project select in the viewer menu never grows past this. */
  --hg-proj-row-max-w: 190px;
```

After `  --hg-count-pad-phone: 0 11px;` add:

```css
  /* The counter row fades out over this width at its right edge, where it scrolls. */
  --hg-counts-fade: 24px;
```

- [ ] **Step 5: `vinnubord.css`, rules**

1. The two selector lists that style the list sort select (near line 1660) get the new row. Replace `.hg-list-sort select, .hg-recent-row select {` with `.hg-list-sort select, .hg-recent-row select, .hg-proj-row select {`, and in the hover rule under it replace `.hg-recent-row select:hover, .hg-recent-row select:focus-visible {` with `.hg-recent-row select:hover, .hg-recent-row select:focus-visible, .hg-proj-row select:hover, .hg-proj-row select:focus-visible {`. Directly under the hover rule add:

```css
.hg-proj-row select { min-width: 0; max-width: var(--hg-proj-row-max-w); text-overflow: ellipsis; color: var(--hg-ink); }
```

2. Replace the rules from `.hg-top {` through `.hg-top-b { margin-left: auto; }` with:

```css
.hg-top {
  position: relative; flex: none; display: grid; align-items: center;
  /* Row one: the name gives way first (it ends in an ellipsis), the empty
     fourth track takes what is left, the buttons keep their width. */
  grid-template-columns: minmax(0, auto) auto auto minmax(0, 1fr) auto;
  grid-template-areas: "a s g . b" "f f f f f";
  gap: var(--hg-top-row-gap) var(--hg-top-gap);
  padding: calc(var(--hg-top-pad-y) + var(--hg-safe-top)) calc(var(--hg-top-pad-x) + var(--hg-safe-right)) var(--hg-top-pad-y) calc(var(--hg-top-pad-x) + var(--hg-safe-left));
  background: var(--hg-top-bg);
  border-bottom: 1px solid var(--hg-top-border); color: var(--hg-ink); font-family: var(--hg-font); font-size: var(--hg-top-size);
}
.hg-top button, .hg-top select, .hg-top input { font: inherit; }
.hg-top-a, .hg-top-g, .hg-top-b, .hg-top-s { display: flex; align-items: center; gap: var(--hg-top-gap); flex: none; }
.hg-top-a { grid-area: a; min-width: 0; }
.hg-top-s { grid-area: s; }
.hg-top-g { grid-area: g; }
.hg-top-b { grid-area: b; }
```

3. In `.hg-brand {`, add `flex: none;` to the declarations.

4. Replace the rules from `.hg-proj {` through `.hg-proj-select svg { position: absolute; ... }` (the box, the select, its focus and option rules, the shared caret rule and the caret position) with:

```css
/* The project name: text beside the raven. It is chosen in the viewer menu. */
.hg-proj {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-weight: 700; font-size: var(--hg-proj-size); color: var(--hg-ink-2);
}
.hg-ddb svg {
  width: var(--hg-caret); height: var(--hg-caret); stroke: currentColor; stroke-width: 1.6; fill: none;
  stroke-linecap: round; stroke-linejoin: round;
}
```

5. Replace the comment above `.hg-counts` and the `.hg-counts { ... }` rule with:

```css
/* Counters, the status filter: the second row. They scroll sideways when the
   row is short of room, and fade out at the right edge so a cut pill reads
   as more to come; the padding lets the last one scroll clear of the fade. */
.hg-counts {
  grid-area: f; display: flex; align-items: center; gap: var(--hg-top-gap-phone); min-width: 0; overflow-x: auto;
  padding-right: var(--hg-counts-fade);
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - var(--hg-counts-fade)), transparent);
  mask-image: linear-gradient(to right, #000 calc(100% - var(--hg-counts-fade)), transparent);
  scrollbar-width: none; -webkit-overflow-scrolling: touch;
}
```

6. In `.hg-clear {`, add `flex: none;` to the declarations.

7. Replace the block from the comment `/* Below 1024 px: two rows. Row one: brand, project | live dot, ...` through the closing brace of `@media (max-width: 1023px)` with:

```css
/* Below 1024 px: two rows of another kind. Row one: raven, project name |
   mine, box, list, live dot, search button, filter button, viewer, new item.
   Row two: the counters across the full width. The package, tag and view
   menus live in the filter sheet (the group is not rendered here). The search
   field opens as a third row. */
@media (max-width: 1023px) {
  /* The side panel (768 to 1023 px) starts below both rows: two touch high
     rows, two row gaps (the closed search row is an empty track that still
     takes its gap), the paddings and the bottom border. An open search row may
     sit under the panel. The phone sheet uses --hg-sheet-top. */
  :root {
    --hg-panel-top: calc(var(--hg-top-pad-top-phone) + 2 * var(--hg-touch) + 2 * var(--hg-top-gap-phone) + var(--hg-top-pad-bottom-phone) + 1px + var(--hg-safe-top) + 12px);
  }
  .hg-top {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: "a b" "f f" "s s"; gap: var(--hg-top-gap-phone);
    padding: calc(var(--hg-top-pad-top-phone) + var(--hg-safe-top)) calc(var(--hg-top-pad-x-phone) + var(--hg-safe-right)) var(--hg-top-pad-bottom-phone) calc(var(--hg-top-pad-x-phone) + var(--hg-safe-left));
  }
  .hg-top-a, .hg-top-b { gap: var(--hg-top-gap-phone); }
  .hg-top-s { display: none; }
  .hg-top-searching .hg-top-s { display: flex; }
  /* 16 px keeps iOS from zooming into a focused field. */
  .hg-top .hg-search { font-size: var(--hg-fs-field); }
  .hg-search { width: 100%; }
  /* The list takes the whole board under the two row bar, opaque, no blur. */
  .hg-list { left: var(--hg-safe-left); right: var(--hg-safe-right); width: auto; background: var(--hg-board); backdrop-filter: none; -webkit-backdrop-filter: none; border-right: none; }
  .hg-list-row { min-height: var(--hg-touch); }
  /* 16 px keeps iOS from zooming into the sort field or a select of the menu. */
  .hg-list-sort select, .hg-recent-row select, .hg-proj-row select { font-size: var(--hg-fs-field); }
  .hg-search-btn, .hg-filter-btn { display: grid; }
  .hg-brand svg { width: var(--hg-brand-mark-phone); height: var(--hg-brand-mark-phone); }
  .hg-count { padding: var(--hg-count-pad-phone); }
}
```

8. In the `@media (max-width: 479px)` block under it, delete the two lines `.hg-proj-select select { padding: var(--hg-proj-select-pad-tight); }` and `.hg-proj-select svg { display: none; }`. The rest of that block stays until Task 3.

- [ ] **Step 6: Build and run the check**

Run: `npm run test` (expected: all green, the count unchanged, no test touches these files), `npm run build`, restart the preview, `npm run top:hg wide`.
Expected: no `FAIL` line, last line `ok 66/66` (nine checks at each of six desktop widths, six at each of two tablet widths), exit code 0.

- [ ] **Step 7: Commit**

```bash
git add scripts/hg-top.mjs package.json src/vinnubord/components/TopBar.tsx src/vinnubord/vinnubord.css
git commit -m "feat(vinnubord): the top bar in two rows, the project choice in the viewer menu"
```

Verification set: `npm run test`, `npm run build`, `npm run top:hg wide`. Nothing else.

---

### Task 2: The bottom bar

**Files:**
- Create: `src/vinnubord/components/barIcons.tsx`
- Create: `src/vinnubord/components/BottomBar.tsx`
- Modify: `src/vinnubord/pages/BoardPage.tsx`
- Modify: `src/vinnubord/vinnubord.css`
- Modify: `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/is.json`

**Interfaces:**
- Consumes: `npm run top:hg phone` from Task 1.
- Produces: `barIcons.tsx` exports `ListIcon`, `MineIcon`, `SearchIcon`, `FilterIcon`, `PlusIcon`, each `({ className }: { className?: string }) => JSX.Element`. Task 3 uses them in `TopBar`.
- Produces: `BottomBar` with the classes `.hg-bot`, `.hg-bot-list`, `.hg-bot-mine`, `.hg-bot-new`, `.hg-bot-search`, `.hg-bot-filter`. Task 3 points `hg-shots.mjs` at them.

- [ ] **Step 1: The strings**

In `en.json`, inside `"vinnubord"`, directly above the line `"top": {`, add:

```json
    "bottom": {
      "label": "Actions",
      "mine": "With you"
    },
```

Run `npm run translate`. In `is.json` the block lands between `"board"` and `"card"`; set it to exactly:

```json
    "bottom": {
      "label": "Aðgerðir",
      "mine": "Hjá þér"
    },
```

`git diff src/shared/i18n/locales/is.json` must show this block and nothing else. If it shows other keys retranslated, the cache was not copied: restore `is.json`, copy `.is.cache.json` from the main checkout and run again.

- [ ] **Step 2: `barIcons.tsx`**

```tsx
// The icons the top bar and the phone bottom bar share. Size and stroke come
// from the CSS of the button they sit in.
type IconProps = { className?: string }

export function ListIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="3" cy="4" r="1.2" />
      <path d="M6.5 4H14" />
      <circle cx="3" cy="8" r="1.2" />
      <path d="M6.5 8H14" />
      <circle cx="3" cy="12" r="1.2" />
      <path d="M6.5 12H14" />
    </svg>
  )
}

export function MineIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 4.5h10M3 8h10M3 11.5h6" />
      <path d="M11 11.5l1.5 1.5 2.5-3" />
    </svg>
  )
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  )
}

export function FilterIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 4h12M2 8h12M2 12h12" />
      <circle cx="5" cy="4" r="1.6" />
      <circle cx="11" cy="8" r="1.6" />
      <circle cx="7" cy="12" r="1.6" />
    </svg>
  )
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" />
    </svg>
  )
}
```

- [ ] **Step 3: `BottomBar.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { FilterIcon, ListIcon, MineIcon, PlusIcon, SearchIcon } from './barIcons'

type Props = {
  listOpen: boolean
  onToggleList: () => void
  // The list "Hjá þér núna": the number of lines that wait on the viewer, and whether it is open.
  mineCount: number
  mineOpen: boolean
  onToggleMine: () => void
  onNewItem: () => void
  // Opens the search field of the top bar; on while a search word is set.
  searchOn: boolean
  onSearch: () => void
  // Chosen packages and tags, plus one when a view is active.
  picks: number
  filterSheetOpen: boolean
  onOpenFilters: () => void
}

// The bottom bar of a phone (below 768 px): the buttons the one row top bar
// has no room for, at the thumb. List, Hjá þér, new item, search, filters.
// It is a flex child under the board, so the board and everything laid over
// it (zoom control, toast, list) end above it; a sheet rises over it.
export function BottomBar({
  listOpen,
  onToggleList,
  mineCount,
  mineOpen,
  onToggleMine,
  onNewItem,
  searchOn,
  onSearch,
  picks,
  filterSheetOpen,
  onOpenFilters,
}: Props) {
  const { t } = useTranslation()
  return (
    <nav className="hg-bot" aria-label={t('vinnubord.bottom.label')}>
      <button type="button" className={`hg-bot-btn hg-bot-list${listOpen ? ' hg-on' : ''}`} aria-pressed={listOpen} onClick={onToggleList}>
        <span className="hg-bot-icon">
          <ListIcon />
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.list')}</span>
      </button>
      <button
        type="button"
        className={`hg-bot-btn hg-bot-mine${mineOpen ? ' hg-on' : ''}`}
        aria-label={t('vinnubord.mine.button', { count: mineCount })}
        aria-pressed={mineOpen}
        onClick={onToggleMine}
      >
        <span className="hg-bot-icon">
          <MineIcon />
          {mineCount > 0 && <em className="hg-bot-badge hg-bot-badge-mine">{mineCount}</em>}
        </span>
        <span className="hg-bot-text">{t('vinnubord.bottom.mine')}</span>
      </button>
      <span className="hg-bot-slot">
        <button type="button" className="hg-bot-new" aria-label={t('vinnubord.top.newItem')} onClick={onNewItem}>
          <PlusIcon />
        </button>
      </span>
      <button type="button" className={`hg-bot-btn hg-bot-search${searchOn ? ' hg-on' : ''}`} onClick={onSearch}>
        <span className="hg-bot-icon">
          <SearchIcon />
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.search')}</span>
      </button>
      <button
        type="button"
        className={`hg-bot-btn hg-bot-filter${picks > 0 ? ' hg-on' : ''}`}
        aria-expanded={filterSheetOpen}
        onClick={onOpenFilters}
      >
        <span className="hg-bot-icon">
          <FilterIcon />
          {picks > 0 && <em className="hg-bot-badge">{picks}</em>}
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.filters')}</span>
      </button>
    </nav>
  )
}
```

- [ ] **Step 4: `BoardPage.tsx`**

1. Imports: add `import { useIsMobile } from '../../shared/hooks/useIsMobile'` under the `useMediaQuery` import, and `import { BottomBar } from '../components/BottomBar'` above the `FilterSheet` import.

2. Directly under `const narrow = useMediaQuery('(max-width: 1023px)')` add:

```tsx
  // Below 768 px the bottom bar carries the buttons of the top bar.
  const phone = useIsMobile()
```

3. In the returned tree, between `</Board>` and `<PanelShell`, add:

```tsx
      {phone && (
        <BottomBar
          listOpen={listShown}
          onToggleList={toggleListWithReader}
          mineCount={mineCount}
          mineOpen={mineOpen}
          onToggleMine={toggleMine}
          onNewItem={() => setNewOpen(true)}
          searchOn={filterApi.filter.q !== ''}
          onSearch={() => setSearchRequest((n) => n + 1)}
          picks={picks}
          filterSheetOpen={filtersOpen}
          onOpenFilters={() => setFiltersOpen(true)}
        />
      )}
```

- [ ] **Step 5: `vinnubord.css`**

1. Tokens. In `:root`, directly above the line `/* ---------- New item sheet ---------- */`, add:

```css
  /* ---------- Bottom bar (phones) ---------- */
  --hg-bot-h: 60px;
  --hg-bot-pad-x: 6px;
  --hg-bot-gap: 4px;
  --hg-bot-icon: 18px;
  --hg-bot-text-size: 11px;
  --hg-bot-new-w: 52px;
  --hg-bot-new-h: 44px;
  --hg-radius-bot-new: 14px;
  --hg-bot-badge-top: -8px;
  --hg-bot-badge-overlap: 6px;

```

2. Rules. Directly above the comment `/* ---------- New item sheet: centred dialog, bottom sheet on phones ---------- */`, add:

```css
/* ---------- Bottom bar: the buttons of a phone, under the board ----------
   Rendered below 768 px only (BoardPage). A flex child after the board, so
   the board ends above it. No z-index: a sheet (--hg-panel-z, --hg-new-z)
   rises over it. It carries the bottom safe area for the whole page. */
.hg-bot {
  flex: none; display: flex; align-items: stretch; height: calc(var(--hg-bot-h) + var(--hg-safe-bottom));
  padding: 0 calc(var(--hg-bot-pad-x) + var(--hg-safe-right)) var(--hg-safe-bottom) calc(var(--hg-bot-pad-x) + var(--hg-safe-left));
  background: var(--hg-top-bg); border-top: 1px solid var(--hg-line); color: var(--hg-ink-2); font-family: var(--hg-font);
}
.hg-bot-btn {
  flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--hg-bot-gap);
  border: none; background: none; color: var(--hg-ink-2); font: inherit; font-size: var(--hg-bot-text-size); font-weight: 600; cursor: pointer;
}
.hg-bot-btn.hg-on { color: var(--hg-ink); }
.hg-bot-btn:focus-visible, .hg-bot-new:focus-visible { outline: 2px solid var(--hg-pill-hover); outline-offset: -4px; }
.hg-bot-icon { position: relative; display: grid; place-items: center; }
.hg-bot svg {
  width: var(--hg-bot-icon); height: var(--hg-bot-icon); stroke: currentColor; stroke-width: 1.8; fill: none; stroke-linecap: round;
}
.hg-bot-list circle { fill: currentColor; stroke: none; }
.hg-bot-filter circle { fill: var(--hg-top-bg); }
.hg-bot-text { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The number on Hjá þér and on Síur: at the upper right of the icon. */
.hg-bot-badge {
  position: absolute; top: var(--hg-bot-badge-top); left: calc(100% - var(--hg-bot-badge-overlap));
  min-width: var(--hg-filter-badge-size); height: var(--hg-filter-badge-size); padding: var(--hg-ddb-badge-pad);
  border-radius: var(--hg-radius-mine-badge); background: var(--hg-ink); color: var(--hg-board);
  font-size: var(--hg-mine-badge-size); font-style: normal; font-weight: 800; display: grid; place-items: center;
}
.hg-bot-badge-mine { background: var(--hg-coral); }
.hg-bot-slot { flex: 1; display: grid; place-items: center; }
.hg-bot-new {
  width: var(--hg-bot-new-w); height: var(--hg-bot-new-h); display: grid; place-items: center; border: none; cursor: pointer;
  border-radius: var(--hg-radius-bot-new); background: var(--hg-btn-primary-bg); color: var(--hg-btn-primary-ink);
}
.hg-bot-new svg { stroke-width: 2.2; }
/* The bar carries the safe area, so nothing on the board adds it again:
   the zoom control, the toast, the selection bar and the list read these. */
@media (max-width: 767px) {
  .hg-board-wrap {
    --hg-safe-bottom: 0px;
    --hg-control-stack: calc(2 * var(--hg-control-inset) + var(--hg-touch) + 2 * var(--hg-control-pad) + 2px);
  }
}

```

3. The notice lies in the page, not in the board, so it must clear the bar itself. In the `@media (max-width: 767px)` rule directly under `.hg-notice button:hover, ...` replace `bottom: var(--hg-control-stack);` with `bottom: calc(var(--hg-control-stack) + var(--hg-bot-h));` (here `--hg-control-stack` is the root value, which still holds the safe area the bar adds).

- [ ] **Step 6: Build and run the check**

Run: `npm run test`, `npm run build`, restart the preview, `npm run top:hg phone`.
Expected: last line `FAIL 31/34`, exit code 1, with exactly three FAIL lines, all named `the top bar is the counters and the avatar only` (at 480, 390 and 360: the top bar keeps its buttons until Task 3). Then `npm run top:hg wide`: `ok 66/66`.

- [ ] **Step 7: Commit**

```bash
git add src/vinnubord/components/barIcons.tsx src/vinnubord/components/BottomBar.tsx src/vinnubord/pages/BoardPage.tsx src/vinnubord/vinnubord.css src/shared/i18n/locales/en.json src/shared/i18n/locales/is.json
git commit -m "feat(vinnubord): a bottom bar on phones with list, mine, new item, search and filters"
```

Verification set: `npm run test`, `npm run build`, `npm run top:hg phone` (three expected FAIL lines as above), `npm run top:hg wide`. Nothing else.

---

### Task 3: The phone top bar

**Files:**
- Modify: `src/vinnubord/components/TopBar.tsx`
- Modify: `src/vinnubord/vinnubord.css`
- Modify: `scripts/hg-shots.mjs`

**Interfaces:**
- Consumes: the five icons of `barIcons.tsx` and the `.hg-bot-*` classes from Task 2.

- [ ] **Step 1: `TopBar.tsx`, what a phone renders**

1. Imports: add `import { useIsMobile } from '../../shared/hooks/useIsMobile'` and `import { FilterIcon, ListIcon, MineIcon, PlusIcon, SearchIcon } from './barIcons'`.

2. Under `const narrow = useMediaQuery('(max-width: 1023px)')` add:

```tsx
  // Below 768 px the bar is the counters and the viewer menu; BottomBar has the buttons.
  const phone = useIsMobile()
```

3. Wrap the whole `<div className="hg-top-a"> ... </div>` in `{!phone && ( ... )}`.

4. In `.hg-top-b`, wrap the three buttons before the live dot (`.hg-mine-btn`, `.hg-zone-btn`, `.hg-list-btn`) together in `{!phone && ( <> ... </> )}`. Wrap the `.hg-search-btn` button in `{!phone && ( ... )}`. The filter button's condition `{narrow && (` becomes `{narrow && !phone && (`. Wrap the `.hg-new` button in `{!phone && ( ... )}`. The live dot, the participants list and `ViewerMenu` stay unconditional.

5. Replace the inline `<svg>` of each of these with the shared icon, markup otherwise unchanged: the mine button (`<MineIcon />`), the list button (`<ListIcon />`), the search button (`<SearchIcon />`), the filter button (`<FilterIcon />`), the new item button (`<PlusIcon />`), and the icon of the search field (`<SearchIcon className="hg-search-icon" />`). The raven, the clock of the recent pill and the Kassi icon stay inline, nothing else uses them.

6. In the comment above `export function TopBar` (written in Task 1) add as its last sentences, before "The bar sits outside": `Below 768 px the bar is one row, the counters and the viewer menu, and BottomBar carries the buttons; the search field then opens as a second row.`

- [ ] **Step 2: `TopBar.tsx`, the focus inside the tap**

The effect that answers `searchRequest` (the one that begins `if (searchRequest === handledRequest.current) return`) becomes a `useLayoutEffect`, and the comment above it gets one more sentence:

```tsx
  // Only a request made while this bar is mounted opens the search: the bar
  // mounts again after a project switch, and an old count must not steal focus.
  // A layout effect, like the focus itself: a tap on the search button of the
  // bottom bar must reach focus() inside the same tap, or an iPhone keeps its
  // keyboard shut.
  const handledRequest = useRef(searchRequest)
  useLayoutEffect(() => {
    if (searchRequest === handledRequest.current) return
    handledRequest.current = searchRequest
    openSearch()
  }, [searchRequest, openSearch])
```

This was the only `useEffect` of the file: remove `useEffect` from the `react` import list, or the build fails on an unused import.

- [ ] **Step 3: `vinnubord.css`**

1. Delete the rule and its comment:

```css
/* Phones keep the top bar they had: no room for the Kassi button next to the project name. */
@media (max-width: 767px) {
  .hg-zone-btn { display: none; }
}
```

2. Replace the whole `@media (max-width: 479px) { ... }` block of the top bar and the comment above it (`/* Phones: the raven, the caret and the live dot give their place ...`) with:

```css
/* Phones (below 768 px): one row, the counters and the viewer's avatar. The
   raven, the project name and every button but the avatar are not rendered
   (TopBar); the bottom bar carries them. The search field opens as a second
   row: no row gap, so the closed row takes no room, and the open one brings
   its own. The live dot is clipped, not removed: a screen reader still hears
   the status. */
@media (max-width: 767px) {
  .hg-top { grid-template-areas: "f b" "s s"; row-gap: 0; }
  .hg-top-searching .hg-top-s { margin-top: var(--hg-top-gap-phone); }
  .hg-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
}
```

- [ ] **Step 4: `scripts/hg-shots.mjs`**

Each button the script presses is in one bar or the other, never both, so each locator takes both classes. Replace, everywhere they occur in the file:

- `page.locator('.hg-filter-btn')` with `page.locator('.hg-filter-btn, .hg-bot-filter')`
- `page.locator('.hg-search-btn')` with `page.locator('.hg-search-btn, .hg-bot-search')`
- `page.locator('.hg-new')` with `page.locator('.hg-new, .hg-bot-new')`
- `page.locator('.hg-list-btn')` with `page.locator('.hg-list-btn, .hg-bot-list')` (three places)
- `page.locator('.hg-mine-btn')` with `page.locator('.hg-mine-btn, .hg-bot-mine')`

`scripts/hg-timing.mjs` runs at 1440 px and is not touched.

- [ ] **Step 5: Build and run the checks**

Run: `npm run test`, `npm run build`, restart the preview, `npm run top:hg`.
Expected: no `FAIL` line, last line `ok 100/100`, exit code 0.

Then `SITE=http://localhost:4173 npm run shots:hg phone` (the shots open cards, which writes the smoke user's read marks, as before). Expected: it runs to the end with no thrown locator error, and `.playwright-mcp/shots/phone-1-load.png` shows one row at the top (counters and one avatar) and the five buttons at the bottom; `phone-8-list.png` shows the list ending above the bottom bar; `phone-6-search.png` shows the search field as a second row at the top.

- [ ] **Step 6: Commit**

```bash
git add src/vinnubord/components/TopBar.tsx src/vinnubord/vinnubord.css scripts/hg-shots.mjs
git commit -m "feat(vinnubord): a phone's top bar is the counters and the avatar"
```

Verification set: `npm run test`, `npm run build`, `npm run top:hg` (all three parts), `npm run shots:hg phone` and the three pictures named above. Nothing else.

---

### Task 4: Shots and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/37-haus-og-nedri-stika.md`
- Modify: `docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md` (the status line)

- [ ] **Step 1: The pictures**

On the worktree's preview: `SITE=http://localhost:4173 npm run shots:hg tablet` and `npm run top:hg` (which leaves `top-<width>.png` in `.playwright-mcp/shots/`). Read `top-1920.png`, `top-1366.png`, `top-1024.png`, `top-390.png`, `tablet-1-load.png`, `phone-4-filters.png` and `phone-14-mine.png` (the phone shots are from Task 3) and check against the mockup: two rows on the desktop with every counter whole, the tablet bar as before without a select, the phone with one row at the top and five buttons at the bottom, sheets rising over the bottom bar. A difference from the mockup that is not a difference in data is a finding for the controller, not something to fix in this task.

- [ ] **Step 2: `CLAUDE.md`**

1. Current state: after the `Óskir J6` bullet add one bullet, in the style of its neighbours:

```markdown
- Haus og neðri stika (2026-12): the top bar in two rows and a bottom bar on phones, no migration. From 1024 px row one holds the raven, the project name as text, search, the menus and the buttons, and row two every counter, with "Hreinsa" last. The project is chosen in the viewer menu (`.hg-proj-row`). Below 768 px `TopBar` renders the counters and the viewer menu only, and `BottomBar` (`.hg-bot`, a flex child under the board) carries list, Hjá þér, new item, search and filters. `npm run top:hg` checks the layout at eleven widths. See `docs/progress/37-haus-og-nedri-stika.md`.
```

Add `docs/progress/37-haus-og-nedri-stika.md` to the sentence that lists the progress docs.

2. Commands: add under the `shots:hg` line:

```markdown
npm run top:hg [wide|phone|all]  # layout check of the top bar and the phone bottom bar at eleven widths, read only, against SITE (default http://localhost:4173); prints one line per check and exits 1 on a FAIL
```

3. Folder structure: in the `components/` line add `BottomBar` after `TopBar` and `barIcons (the icons the two bars share)` after it; in the `scripts/` line add `hg-top (layout check of the two bars)`.

4. Design System: the token group list names "Top bar and filter menus": add "Bottom bar (phones)" after it. Replace the paragraph that begins `Narrow top bar (2026-11-25):` with one that says what is true now: the project name is a text span (`.hg-proj`) that ends in an ellipsis, the top bar is a grid at every width (`"a s g . b" / "f f f f f"` from 1024 px, `"a b" / "f f" / "s s"` below it, `"f b" / "s s"` below 768 px), the counter row scrolls and fades over `--hg-counts-fade`, and on phones `.hg-board-wrap` sets `--hg-safe-bottom` to 0 and redefines `--hg-control-stack`, because the bottom bar carries the safe area.

5. Key Patterns, the bullet `Touch devices`: replace `(the top bar has one more of its own, below 480 px, see Design System)` with `(the top bar has no breakpoint of its own any more)`.

Read each paragraph you touch in full first; keep every sentence that is still true.

- [ ] **Step 3: The progress doc**

`docs/progress/37-haus-og-nedri-stika.md`, in the shape of `docs/progress/36-oskir-j6.md`: the head line with plan, spec and card `4184105d`; "What was built" with one bullet per task and its commit; "Rulings" (any choice made during the build that the plan did not make); "Walk" with the last output line of `npm run top:hg` and the pictures read; "For Heimir to try" with these three lines: the search button of the bottom bar opens the keyboard on his iPhone; the bottom bar clears the home indicator; the project choice in the menu on phone and desktop. "Open items": whatever the reviews deferred, or "None".

- [ ] **Step 4: The spec status**

In `docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md` the line `Staða:` becomes `Staða: samþykkt af Heimi 2026-12-08, byggt (sjá docs/progress/37-haus-og-nedri-stika.md).`

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md docs/progress/37-haus-og-nedri-stika.md docs/superpowers/specs/2026-12-08-haus-og-nedri-stika-design.md
git commit -m "docs(vinnubord): the top bar in two rows and the bottom bar"
```

Verification set: the pictures of Step 1 and `npm run top:hg`. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main` (a conflict in `en.json` or `is.json` is two additions, keep both, and keep the keys of `is.json` in alphabetical order), `npm run test`, `npm run build`, `npm run top:hg` on a fresh preview, `git push origin HEAD:main`. There is no migration.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's cache. Do not copy the file over it:

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/haus/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Then remove the worktree and delete the branch. After Vercel has deployed: `SITE=https://huginn.pro npm run top:hg` from the main checkout, expected `ok N/N`.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The card is `4184105d`; the plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge and the check on huginn.pro: `file add 4184105d docs/progress/37-haus-og-nedri-stika.md --project metta --repo-path docs/progress/37-haus-og-nedri-stika.md --note "Haus og neðri stika: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then one action on Heimir, because only his phone can show it:

```bash
node cli/huginn.mjs action add 4184105d --project metta --owner H --kind check --title "Prófa nýja hausinn og neðri stikuna á símanum" --body "Opnaðu huginn.pro á símanum. 1) Ýttu á Leita í neðri stikunni: lyklaborðið á að opnast strax. 2) Neðri stikan á að sitja ofan við heimalínuna, ekki undir henni. 3) Ýttu á avatarinn: Verkefni er efst í valmyndinni og skiptir milli Mettu og Fasteignasölunnar. Ef eitthvað af þessu bregst, skrifaðu hvað í spjallið á þessu handtaki."
```

- Then `plan set <plan id> --project metta --status done`. The card then waits on Heimir through the action; when he has checked it, the card is closed.
- Last: `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.
