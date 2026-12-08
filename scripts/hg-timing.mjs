// Times a click to the updated screen: three answers from the mine list and
// two snoozes from a card's Staða tab, and counts the board loads each one
// starts. Signs in as the smoke user with the repo .env like hg-shots.mjs,
// makes its own card with five actions in metta like hg-smoke.mjs and deletes
// it at the end. Usage: node scripts/hg-timing.mjs, SITE defaults to the
// local preview (npm run build && npm run preview).
import { readFileSync } from 'node:fs'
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
const me = auth.data.user.id
const session = JSON.stringify(auth.data.session)
const key = `sb-${ref}-auth-token`

const SITE = process.env.SITE ?? 'http://localhost:4173'
const WAIT = 15000

// Runs before the app: the session and Icelandic.
const init = ([k, s]) => {
  if (!localStorage.getItem(k)) localStorage.setItem(k, s)
  localStorage.setItem('huginn.lang', 'is')
}

const must = (r, what) => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data
}

let itemId = null
let browser = null
let failure = null
try {
  const project = must(await sb.from('hg_projects').select('id').eq('slug', 'metta').single(), 'project')
  const item = must(
    await sb
      .from('hg_items')
      .insert({ project_id: project.id, title: 'Prófanir: tímamæling', status: 'waiting', waiting_on: me, created_by: me })
      .select('id')
      .single(),
    'insert item',
  )
  itemId = item.id
  must(
    await sb.from('hg_actions').insert(
      [1, 2, 3, 4, 5].map((n) => ({
        project_id: project.id,
        item_id: itemId,
        kind: 'text',
        title: `Tímamæling ${n}`,
        body: 'Tímamæling.',
        owner: me,
      })),
    ),
    'insert actions',
  )

  browser = await chromium.launch({ headless: true })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(init, [key, session])
  const page = await ctx.newPage()
  // loadBoard reads the rulings once per page of them and nothing else does.
  let rulingRequests = 0
  page.on('request', (r) => {
    if (r.url().includes('/rest/v1/hg_rulings')) rulingRequests++
  })
  await page.goto(`${SITE}/p/metta`, { waitUntil: 'networkidle' })
  await page.locator('.hg-mine-btn').waitFor({ timeout: WAIT })
  const perLoad = rulingRequests
  if (perLoad === 0) throw new Error('the first load made no hg_rulings request')
  const loads = (from) => {
    const n = (rulingRequests - from) / perLoad
    return Number.isInteger(n) ? String(n) : n.toFixed(1)
  }

  const row = (n) => page.getByRole('button', { name: `Opna Tímamæling ${n}`, exact: true })
  // The list button toggles, so it is pressed only while the list is shut.
  const openList = async () => {
    const btn = page.locator('.hg-mine-btn')
    if (!(await btn.evaluate((el) => el.classList.contains('hg-on')))) await btn.click()
  }

  const answerMs = []
  const answerLoads = []
  for (const n of [1, 2, 3]) {
    await openList()
    await row(n).click()
    await page.getByPlaceholder('Skrifaðu svarið hér', { exact: true }).fill('svar')
    const from = rulingRequests
    const t0 = performance.now()
    await page.getByRole('button', { name: 'Senda svar', exact: true }).click()
    await page.locator('.hg-ar-closed').waitFor({ state: 'visible', timeout: WAIT })
    answerMs.push(Math.round(performance.now() - t0))
    await page.waitForTimeout(6000)
    answerLoads.push(loads(from))
    await page.getByRole('button', { name: 'Til baka í listann', exact: true }).first().click()
  }

  const snoozeMs = []
  const snoozeLoads = []
  let snoozed = 0
  for (const n of [4, 5]) {
    await openList()
    await row(n).click()
    await page.locator('.hg-ar-meta button').click()
    await row(n).click()
    await page.locator('summary:visible').filter({ hasText: /^Fresta$/ }).click()
    const from = rulingRequests
    const t0 = performance.now()
    await page.getByRole('button', { name: /^Á morgun/ }).click()
    snoozed++
    await page
      .locator('summary:visible')
      .filter({ hasText: new RegExp(`^Frestað \\(${snoozed}\\)$`) })
      .waitFor({ state: 'visible', timeout: WAIT })
    snoozeMs.push(Math.round(performance.now() - t0))
    await page.waitForTimeout(6000)
    snoozeLoads.push(loads(from))
  }

  console.log(`answer ms: ${answerMs.join(', ')} (loads started: ${answerLoads.join(', ')})`)
  console.log(`snooze ms: ${snoozeMs.join(', ')} (loads started: ${snoozeLoads.join(', ')})`)
} catch (e) {
  failure = e
} finally {
  // Runs even on failure so nothing is left behind. The actions go with the item.
  if (itemId) {
    const d = await sb.from('hg_items').delete().eq('id', itemId).select('id')
    if (d.error) console.error(`cleanup failed, leaked hg_items id ${itemId}: ${d.error.message}`)
    else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_items id ${itemId}`)
  }
  if (browser) await browser.close()
  // Local scope ends this session only, so a smoke or shots run beside it keeps its own.
  await sb.auth.signOut({ scope: 'local' })
}
if (failure) {
  console.log(`FAIL: ${failure.message}`)
  process.exit(1)
}
