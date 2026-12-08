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
  await page.evaluate(() => history.back())
  await page.waitForTimeout(500)
  check(w, 'back closes the viewer menu and stays on the board', (await page.locator('.hg-viewer-menu').count()) === 0 && page.url().endsWith('/p/metta'), page.url())
  if (w === 1920) {
    // Review Focus 2: leaving the board with a layer open strands no entry.
    await page.locator('.hg-viewer').click()
    await page.waitForSelector('.hg-viewer-menu')
    await page.locator('.hg-viewer-menu a[href$="/stillingar"]').click()
    await page.waitForSelector('.hg-set')
    await page.evaluate(() => history.back())
    await page.waitForSelector('.hg-top .hg-count', { timeout: 30000 })
    await page.waitForTimeout(800)
    check(w, 'back from the settings page lands on a board with nothing open', page.url().endsWith('/p/metta') && (await page.locator('.hg-viewer-menu, .hg-panel-open').count()) === 0 && (await page.evaluate(() => history.state?.hgDepth ?? 0)) === 0, page.url())
  }
}

// The mine list in the side panel starts below the bar (from 768 px).
async function panelCheck(page, w) {
  await page.locator('.hg-mine-btn').click()
  await page.waitForSelector('.hg-mine')
  await page.waitForTimeout(500)
  const m = await measure(page)
  check(w, 'the side panel starts below the bar', m.panel !== null && m.panel.top >= m.top.bottom, JSON.stringify({ panel: m.panel?.top, top: m.top.bottom }))
  await page.evaluate(() => history.back())
  await page.waitForTimeout(600)
  check(w, 'back closes the side panel and stays on the board', (await page.locator('.hg-panel-open').count()) === 0 && page.url().endsWith('/p/metta') && (await page.evaluate(() => history.state?.hgDepth ?? 0)) === 0, page.url())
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
  // Review Focus 1: a long project name, a long view name and picks on Pakki
  // and Tögg. DOM only, like the counter clones, never clicked: the view name
  // and the pick counts are the em badges the menus render.
  await page.evaluate(() => {
    document.querySelector('.hg-top-a .hg-proj').textContent = 'Fasteignasala Austurlands og nágrennis, aðalverkefni ársins'
    const badge = (btn, text) => {
      let em = btn.querySelector('em')
      if (!em) {
        em = document.createElement('em')
        btn.insertBefore(em, btn.querySelector('svg'))
      }
      em.textContent = text
      em.title = text
      btn.classList.add('hg-on')
    }
    const viewName = 'Allt sem bíður eftir svari frá viðskiptavininum nú' // 50 characters
    badge(document.querySelector('.hg-top-g .hg-view-ddb'), viewName)
    for (const btn of document.querySelectorAll('.hg-top-g .hg-ddb:not(.hg-view-ddb)')) badge(btn, '3')
  })
  const l = await measure(page)
  const rowOne = await page.evaluate(() => ({
    brand: document.querySelector('.hg-brand').getBoundingClientRect().right,
    search: document.querySelector('.hg-top-s').getBoundingClientRect().left,
  }))
  check(w, 'a long project name and view name keep row one on screen', l.topScrollW <= l.vw && l.docW <= l.vw && l.newBtn.right <= l.vw && l.a.right <= l.vw / 2 && rowOne.brand <= rowOne.search, JSON.stringify({ top: l.topScrollW, newRight: l.newBtn.right, a: l.a.right, ...rowOne }))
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
  // Heimir 2026-12-08: the mine list ends above the bottom bar, and the same
  // button closes it again.
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  const mn = await measure(page)
  await page.evaluate(() => document.documentElement.style.setProperty('--hg-safe-bottom', '34px'))
  const mi = await measure(page)
  await page.evaluate(() => document.documentElement.style.removeProperty('--hg-safe-bottom'))
  check(w, 'the mine list opens from the bottom bar and ends above it', (await page.locator('.hg-mine').isVisible()) && mn.panel !== null && mn.panel.bottom <= mn.bot.top + 1 && mi.panel !== null && Math.abs(mi.panel.bottom - mi.bot.top) <= 1, JSON.stringify({ panel: mn.panel?.bottom, bot: mn.bot.top, inset: { panel: mi.panel?.bottom, bot: mi.bot.top } }))
  // Heimir 2026-12-08: on a phone the panel is a page from the top edge down to the bar, with nothing to drag.
  check(w, 'the panel is a page from the top edge', mn.panel !== null && Math.abs(mn.panel.top) <= 1 && mn.panel.left === 0 && mn.panel.right === mn.vw && (await page.locator('.hg-sheet-handle, .hg-sheet-close').count()) === 0, JSON.stringify({ panel: mn.panel }))
  check(w, 'the middle of the bar is back while something is open', (await page.locator('.hg-bot-back').isVisible()) && (await page.locator('.hg-bot-new').count()) === 0)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the bottom bar closes the mine list', (await page.locator('.hg-panel-open').count()) === 0)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-back').click()
  await page.waitForTimeout(600)
  check(w, 'the back button closes the page and the plus is there again', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-bot-new').isVisible()))
  // Review Focus 4: the second tap of a double tap lands where the plus now is.
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-slot').dblclick()
  await page.waitForTimeout(600)
  check(w, 'a double tap on back does not open a new item', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-new-head').count()) === 0)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-list').click()
  await page.waitForTimeout(500)
  check(w, 'the list button closes the sheet and opens the list', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-list').isVisible()))
  await page.locator('.hg-bot-list').click()
  await page.waitForTimeout(300)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-search').click()
  await page.waitForTimeout(300)
  check(w, 'the search button closes the sheet and focuses the field', (await page.locator('.hg-panel-open').count()) === 0 && (await page.evaluate(() => document.activeElement?.classList.contains('hg-search') === true)))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.locator('.hg-bot-new').click()
  await page.waitForTimeout(500)
  check(w, 'the new item sheet opens from the bottom bar', await page.locator('.hg-new-head').first().isVisible())
  await page.evaluate(() => history.back())
  await page.waitForTimeout(500)
  check(w, 'back closes the new item sheet', (await page.locator('.hg-new-head').count()) === 0 && page.url().endsWith('/p/metta'), page.url())
  // The keyboard: a lower visual viewport at the same width. The bar hides and comes back.
  await page.setViewportSize({ width: w, height: 480 })
  await page.waitForTimeout(400)
  const hidden = !(await page.locator('.hg-bot').isVisible())
  await page.setViewportSize({ width: w, height: 844 })
  await page.waitForTimeout(400)
  check(w, 'the bottom bar hides while the keyboard is up and comes back', hidden && (await page.locator('.hg-bot').isVisible()))
  // Back closes the top layer, one at a time, and never leaves the board.
  const depth = () => page.evaluate(() => history.state?.hgDepth ?? 0)
  const back = async () => {
    await page.evaluate(() => history.back())
    await page.waitForTimeout(600)
  }
  await page.locator('.hg-bot-list').click()
  await page.waitForSelector('.hg-list')
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the list and the mine list are two entries', (await depth()) === 2, String(await depth()))
  await back()
  check(w, 'back closes the mine list and the list shows', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-list').isVisible()) && (await depth()) === 1, String(await depth()))
  await back()
  check(w, 'back closes the list and stays on the board', (await page.locator('.hg-list').count()) === 0 && page.url().endsWith('/p/metta') && (await depth()) === 0, page.url())
  await page.locator('.hg-bot-filter').click()
  await page.waitForTimeout(500)
  await back()
  check(w, 'back closes the filter sheet', (await page.locator('.hg-filter-head').count()) === 0 && (await depth()) === 0, String(await depth()))
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'a layer closed on screen takes its entry back', (await depth()) === 0, String(await depth()))
  await menuCheck(page, w)
  // Review Focus 4 by another route: a menu closes on a pointer down outside it, so the back arrow takes that press itself.
  await page.locator('.hg-viewer').click()
  await page.waitForSelector('.hg-viewer-menu')
  // A tap, as on a phone: a mouse click finds its target gone and fires no click at all.
  await page.locator('.hg-bot-back').tap()
  await page.waitForTimeout(600)
  check(w, 'the back arrow with a menu open closes the menu and opens no new item', (await page.locator('.hg-viewer-menu').count()) === 0 && (await page.locator('.hg-new-head').count()) === 0 && (await page.evaluate(() => history.state?.hgDepth ?? 0)) === 0)
  if (w === 390) {
    // Review Focus 3: the entry of a page left open over a reload has no layer.
    await page.locator('.hg-bot-mine').click()
    await page.waitForTimeout(600)
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('.hg-top .hg-count', { timeout: 30000 })
    await page.waitForTimeout(800)
    check(w, 'a reload with a page open strands no entry', (await depth()) === 0 && (await page.locator('.hg-panel-open').count()) === 0, String(await depth()))
  }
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
