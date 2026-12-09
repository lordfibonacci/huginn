import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { putFile, setFileNote } from '../cli/lib/ops.mjs'
import { loadBoard } from '../cli/lib/client.mjs'

const TOTAL = 21

class Fail extends Error {}
const must = (r, what) => {
  if (r.error) throw new Fail(`${what}: ${r.error.message}`)
  return r.data
}
const expect = (cond, msg) => {
  if (!cond) throw new Fail(msg)
}

let passed = 0
let scenario = 'setup'
let itemId = null
let viewId = null
let extraItems = []
let smokeObjects = []
let smokeTags = []
let tagViewId = null
let zoneId = null
let zoneViewIds = []
let projectId = null
let failure = null
let sb = null

const countKinds = (evs) => {
  const counts = {}
  for (const e of evs) counts[e.kind] = (counts[e.kind] ?? 0) + 1
  return counts
}

try {
  const env = {}
  let raw
  try {
    raw = readFileSync(new URL('../.env', import.meta.url), 'utf8')
  } catch {
    throw new Fail('.env not found next to package.json')
  }
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i > 0) env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'HG_SMOKE_EMAIL', 'HG_SMOKE_PASSWORD'].filter(
    (k) => !env[k],
  )
  if (missing.length) throw new Fail(`missing in .env: ${missing.join(', ')}`)

  sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
  const auth = await sb.auth.signInWithPassword({
    email: env.HG_SMOKE_EMAIL,
    password: env.HG_SMOKE_PASSWORD,
  })
  if (auth.error) throw new Fail(`sign in: ${auth.error.message}`)
  const me = auth.data.user.id

  const project = must(await sb.from('hg_projects').select('id').eq('slug', 'metta').single(), 'project')
  projectId = project.id
  const parts = must(
    await sb.from('hg_participants').select('user_id, short, is_service').eq('project_id', projectId),
    'participants',
  )
  const heimir = parts.find((p) => p.short === 'H')
  const arni = parts.find((p) => p.short === 'Á')
  const claude = parts.find((p) => p.is_service)
  expect(heimir && arni && claude, 'participants H, Á and service user not found')

  const readItem = async () =>
    must(
      await sb
        .from('hg_items')
        .select('status, waiting_on, closed_at, updated_at, updated_by')
        .eq('id', itemId)
        .single(),
      'read item',
    )
  const readEvents = async () =>
    must(await sb.from('hg_events').select('kind, data').eq('item_id', itemId).order('created_at'), 'events')
  const ask = async (bodies) =>
    must(
      await sb
        .from('hg_questions')
        .insert(
          bodies.map((b) => ({
            project_id: projectId,
            item_id: itemId,
            body: b,
            asked_by: me,
            asked_to: arni.user_id,
          })),
        )
        .select('id'),
      'insert questions',
    )
  const answer = (id) =>
    sb
      .from('hg_questions')
      .update({ answer: 'yes', answered_by: me, answered_at: new Date().toISOString() })
      .eq('id', id)

  try {
    scenario = '1 questions'
    const item = must(
      await sb
        .from('hg_items')
        .insert({ project_id: projectId, title: 'smoke test item', created_by: me })
        .select('id')
        .single(),
      'insert item',
    )
    itemId = item.id
    const qs = await ask(['q1', 'q2'])
    must(await answer(qs[0].id), 'answer q1')
    let it = await readItem()
    expect(it.waiting_on === null, `waiting_on after first answer is ${it.waiting_on}, expected null`)
    expect(it.status !== 'waiting', 'status after first answer is waiting, expected unchanged')
    // the item now waits on Árni, so answering the last question is a ball move with status already waiting
    must(
      await sb.from('hg_items').update({ status: 'waiting', waiting_on: arni.user_id }).eq('id', itemId),
      'wait on Árni',
    )
    must(await answer(qs[1].id), 'answer q2')
    it = await readItem()
    expect(it.status === 'waiting', `status is ${it.status}, expected waiting`)
    expect(it.waiting_on === claude.user_id, 'waiting_on is not the service user')
    const evs = await readEvents()
    const counts = countKinds(evs)
    const want = { 'item.created': 1, 'question.asked': 2, 'question.answered': 2, 'item.status': 2 }
    for (const [k, n] of Object.entries(want))
      expect(counts[k] === n, `event ${k} count ${counts[k] ?? 0}, expected ${n}`)
    expect(evs.length === 7, `item has ${evs.length} events, expected 7`)
    const move = evs.filter((e) => e.kind === 'item.status').at(-1)
    expect(
      move.data.from === 'waiting' &&
        move.data.to === 'waiting' &&
        move.data.waiting_on === claude.user_id &&
        move.data.waiting_on_from === arni.user_id,
      `ball move event data is ${JSON.stringify(move.data)}`,
    )
    passed++

    scenario = '2 done item'
    must(await sb.from('hg_items').update({ status: 'done' }).eq('id', itemId), 'mark item done')
    const before = await readItem()
    expect(before.closed_at, 'closed_at not set on done')
    const [q3] = await ask(['q3'])
    must(await answer(q3.id), 'answer q3')
    const after = await readItem()
    expect(after.status === 'done', `status after answer on done item is ${after.status}, expected done`)
    expect(after.closed_at === before.closed_at, `closed_at changed from ${before.closed_at} to ${after.closed_at}`)
    passed++

    scenario = '3 actions'
    const act = must(
      await sb
        .from('hg_actions')
        .insert({ project_id: projectId, item_id: itemId, body: 'do it', owner: heimir.user_id })
        .select('id')
        .single(),
      'insert action',
    )
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString() }).eq('id', act.id), 'mark done')
    const a = must(await sb.from('hg_actions').select('done_at, done_by').eq('id', act.id).single(), 'read action')
    expect(a.done_at, 'done_at not set')
    expect(a.done_by === me, `done_by is ${a.done_by}, expected signed-in user`)
    const pre = must(
      await sb
        .from('hg_actions')
        .insert({
          project_id: projectId,
          item_id: itemId,
          body: 'already done',
          owner: heimir.user_id,
          done_at: new Date().toISOString(),
          done_by: heimir.user_id,
        })
        .select('done_by')
        .single(),
      'insert done action',
    )
    expect(pre.done_by === me, `done_by on done insert is ${pre.done_by}, expected signed-in user`)
    const ac = countKinds(await readEvents())
    expect(ac['action.added'] === 2, `event action.added count ${ac['action.added'] ?? 0}, expected 2`)
    expect(ac['action.done'] === 2, `event action.done count ${ac['action.done'] ?? 0}, expected 2`)
    passed++

    scenario = '4 drag'
    const still = await readItem()
    const nEvents = (await readEvents()).length
    must(await sb.from('hg_items').update({ pos_x: 120, pos_y: 80 }).eq('id', itemId), 'move item')
    const moved = await readItem()
    expect(moved.updated_at === still.updated_at, `updated_at changed on drag: ${still.updated_at} to ${moved.updated_at}`)
    expect(moved.updated_by === still.updated_by, 'updated_by changed on drag')
    const nAfter = (await readEvents()).length
    expect(nAfter === nEvents, `drag wrote ${nAfter - nEvents} events, expected 0`)
    passed++

    scenario = '5 reads'
    // The first upsert inserts, the second hits the conflict and updates. A
    // supplied read_at far in the past must be replaced by the server clock
    // on both paths (hg_reads_stamp_trg, migration 0006).
    for (let n = 0; n < 2; n++) {
      const rows = must(
        await sb
          .from('hg_reads')
          .upsert(
            { project_id: projectId, item_id: itemId, user_id: me, read_at: '2000-01-01T00:00:00Z' },
            { onConflict: 'item_id,user_id' },
          )
          .select('read_at'),
        `upsert read ${n + 1}`,
      )
      const at = Date.parse(rows[0]?.read_at ?? '')
      expect(at > Date.parse('2020-01-01T00:00:00Z'), `upsert read ${n + 1} kept the client read_at ${rows[0]?.read_at}`)
    }
    passed++
    scenario = '7 plan moves item'
    const newItem = async (over = {}) => {
      const row = must(
        await sb
          .from('hg_items')
          .insert({ project_id: projectId, title: 'smoke plan item', created_by: me, ...over })
          .select('id')
          .single(),
        'insert plan item',
      )
      extraItems.push(row.id)
      return row.id
    }
    const readOne = async (id) =>
      must(
        await sb.from('hg_items').select('status, waiting_on, closed_at, updated_at, next_step, next_prompt').eq('id', id).single(),
        'read plan item',
      )
    const setNext = async (id) => must(await sb.from('hg_items').update({ next_step: 'n', next_prompt: 'p' }).eq('id', id), 'set next')
    const hasNext = (row) => row.next_step === 'n' && row.next_prompt === 'p'
    const noNext = (row) => row.next_step === null && row.next_prompt === null
    const addPlan = async (id, status = 'todo') =>
      must(
        await sb.from('hg_plans').insert({ project_id: projectId, item_id: id, name: 'p', status }).select('id').single(),
        'insert plan',
      ).id
    const setPlan = async (pid, status) => must(await sb.from('hg_plans').update({ status }).eq('id', pid), `plan ${status}`)
    const statusEvents = async (id) =>
      must(await sb.from('hg_events').select('data').eq('item_id', id).eq('kind', 'item.status').order('created_at'), 'status events')

    // a. a plan in todo moves nothing
    const pItem = await newItem({ status: 'parked' })
    const p1 = await addPlan(pItem)
    let s = await readOne(pItem)
    expect(s.status === 'parked', `after todo plan status is ${s.status}, expected parked`)

    // b. plan building moves a parked item to building and keeps its next step and prompt
    await setNext(pItem)
    await setPlan(p1, 'building')
    s = await readOne(pItem)
    expect(s.status === 'building' && s.waiting_on === null, `after plan building: ${s.status}, ${s.waiting_on}`)
    expect(hasNext(s), `plan building cleared next: ${s.next_step}, ${s.next_prompt}`)

    // c. plan done while another plan is todo puts the item in ready and clears next (0009)
    const p2 = await addPlan(pItem)
    await setPlan(p1, 'done')
    s = await readOne(pItem)
    expect(s.status === 'ready', `after first plan done with a todo plan: ${s.status}, expected ready`)
    expect(noNext(s), `plan done to ready kept next: ${s.next_step}, ${s.next_prompt}`)

    // d. plan done beside a building plan leaves a waiting item alone (waiting on Árni), next too
    await setPlan(p2, 'building')
    must(await sb.from('hg_items').update({ status: 'waiting', waiting_on: arni.user_id }).eq('id', pItem), 'item to waiting')
    await setNext(pItem)
    await setPlan(p1, 'todo')
    await setPlan(p1, 'done')
    s = await readOne(pItem)
    expect(
      s.status === 'waiting' && s.waiting_on === arni.user_id,
      `plan done beside a building plan moved the item: ${s.status}, ${s.waiting_on}`,
    )
    expect(hasNext(s), `plan done beside a building plan cleared next: ${s.next_step}, ${s.next_prompt}`)

    // e. last plan done with an open action waits on its owner
    const act7 = must(
      await sb
        .from('hg_actions')
        .insert({ project_id: projectId, item_id: pItem, body: 'verify', owner: heimir.user_id })
        .select('id')
        .single(),
      'insert action 7',
    )
    await setPlan(p2, 'done')
    s = await readOne(pItem)
    expect(s.status === 'waiting' && s.waiting_on === heimir.user_id, `last plan done with open action: ${s.status}, ${s.waiting_on}`)
    expect(noNext(s), `last plan done with open action kept next: ${s.next_step}, ${s.next_prompt}`)

    // f. with the action done and a question open, waits on the question's recipient
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString() }).eq('id', act7.id), 'done action 7')
    const q7 = must(
      await sb
        .from('hg_questions')
        .insert({ project_id: projectId, item_id: pItem, body: 'q7', asked_by: me, asked_to: arni.user_id })
        .select('id')
        .single(),
      'ask q7',
    )
    await setPlan(p2, 'todo')
    s = await readOne(pItem)
    expect(s.status === 'waiting' && s.waiting_on === heimir.user_id, `plan back to todo moved the item: ${s.status}, ${s.waiting_on}`)
    await setPlan(p2, 'done')
    s = await readOne(pItem)
    expect(s.status === 'waiting' && s.waiting_on === arni.user_id, `last plan done with open question: ${s.status}, ${s.waiting_on}`)

    // i. a no change plan update moves nothing and writes no event
    const nBefore = (await statusEvents(pItem)).length
    const updBefore = s.updated_at
    await setPlan(p2, 'done')
    const sAfter = await readOne(pItem)
    expect((await statusEvents(pItem)).length === nBefore, 'a no change plan update wrote an item.status event')
    expect(sAfter.updated_at === updBefore, 'a no change plan update touched the item updated_at')

    // g. nothing open: the item is done with closed_at
    must(await sb.from('hg_questions').update({ answer: 'ok' }).eq('id', q7.id), 'answer q7')
    await setPlan(p2, 'todo')
    await setNext(pItem)
    await setPlan(p2, 'done')
    s = await readOne(pItem)
    expect(s.status === 'done' && s.closed_at !== null, `last plan done with nothing open: ${s.status}, closed_at ${s.closed_at}`)
    expect(noNext(s), `last plan done with nothing open kept next: ${s.next_step}, ${s.next_prompt}`)

    // h. a done item is never touched
    await setPlan(p2, 'building')
    s = await readOne(pItem)
    expect(s.status === 'done', `plan building on a done item: ${s.status}, expected done`)

    // j. a plan inserted directly as building moves a new item
    const iItem = await newItem()
    await addPlan(iItem, 'building')
    s = await readOne(iItem)
    expect(s.status === 'building', `plan inserted as building: ${s.status}, expected building`)

    // k. the history carries the moves with the signed in user as actor
    const evs7 = must(
      await sb.from('hg_events').select('kind, actor, data').eq('item_id', pItem).eq('kind', 'item.status').order('created_at'),
      'events 7',
    )
    expect(evs7.length >= 6, `item.status events ${evs7.length}, expected at least 6`)
    expect(evs7.every((e) => e.actor === me), 'an item.status event has another actor than the signed in user')
    expect(evs7[0].data.from === 'parked' && evs7[0].data.to === 'building', `first move is ${JSON.stringify(evs7[0].data)}`)
    passed++

    scenario = '8 unread'
    // a: the signed in user's own events are never unread for them, with or without a read mark
    must(await sb.from('hg_reads').delete().eq('item_id', itemId).eq('user_id', me), 'drop read mark')
    const own = must(await sb.rpc('hg_unread', { p_project: projectId }), 'hg_unread')
    expect(!own.some((r) => r.item_id === itemId), `own events reported unread: ${JSON.stringify(own.filter((r) => r.item_id === itemId))}`)
    // b: created_by is stamped from auth.uid() on insert and cannot be rewritten
    const stamped = must(
      await sb
        .from('hg_actions')
        .insert({ project_id: projectId, item_id: itemId, body: 'stamp me', owner: heimir.user_id, created_by: heimir.user_id })
        .select('id, created_by')
        .single(),
      'insert action 8',
    )
    expect(stamped.created_by === me, `created_by is ${stamped.created_by}, expected signed in user`)
    must(await sb.from('hg_actions').update({ created_by: heimir.user_id }).eq('id', stamped.id), 'rewrite created_by')
    const kept = must(await sb.from('hg_actions').select('created_by').eq('id', stamped.id).single(), 'read action 8')
    expect(kept.created_by === me, 'created_by was rewritten on update')
    // c: hg_mark_all_read skips done items (itemId is done since scenario 2), so no mark appears
    must(await sb.rpc('hg_mark_all_read', { p_project: projectId }), 'hg_mark_all_read')
    const none = must(await sb.from('hg_reads').select('read_at').eq('item_id', itemId).eq('user_id', me).maybeSingle(), 'read mark 8 done')
    expect(none === null, 'a done item got a read mark')
    // once reopened the item is open and hg_mark_all_read writes a server stamped read mark
    must(await sb.from('hg_items').update({ status: 'parked' }).eq('id', itemId), 'reopen item 8')
    must(await sb.rpc('hg_mark_all_read', { p_project: projectId }), 'hg_mark_all_read again')
    const mark = must(await sb.from('hg_reads').select('read_at').eq('item_id', itemId).eq('user_id', me).single(), 'read mark 8')
    expect(Date.now() - Date.parse(mark.read_at) < 60_000, `read_at ${mark.read_at} is not fresh`)
    passed++
    scenario = '9 views'
    const posBefore = must(await sb.from('hg_items').select('pos_x, pos_y, updated_at').eq('id', itemId).single(), 'item pos')
    const view = must(
      await sb
        .from('hg_views')
        .insert({ project_id: projectId, name: 'smoke view', filter: { tones: ['gold'], packages: [], tags: [] }, created_by: heimir.user_id })
        .select('id, created_by')
        .single(),
      'insert view',
    )
    viewId = view.id
    expect(view.created_by === me, `view created_by is ${view.created_by}, expected signed in user`)
    must(
      await sb.from('hg_view_positions').upsert({ project_id: projectId, view_id: view.id, item_id: itemId, pos_x: 999, pos_y: 888 }, { onConflict: 'view_id,item_id' }),
      'upsert view position',
    )
    const posAfter = must(await sb.from('hg_items').select('pos_x, pos_y, updated_at').eq('id', itemId).single(), 'item pos after')
    expect(posAfter.pos_x === posBefore.pos_x && posAfter.pos_y === posBefore.pos_y, 'a view position changed the item position')
    expect(posAfter.updated_at === posBefore.updated_at, 'a view position touched the item updated_at')
    // a pack column position in the view (0013) leaves hg_packages alone and goes with the view
    const pack = must(await sb.from('hg_packages').select('id, pos_x, pos_y').eq('project_id', projectId).order('position').limit(1).single(), 'first package')
    must(
      await sb.from('hg_view_pack_positions').upsert({ project_id: projectId, view_id: view.id, package_id: pack.id, pos_x: 777, pos_y: 666 }, { onConflict: 'view_id,package_id' }),
      'upsert view pack position',
    )
    const packAfter = must(await sb.from('hg_packages').select('pos_x, pos_y').eq('id', pack.id).single(), 'package pos after')
    expect(packAfter.pos_x === pack.pos_x && packAfter.pos_y === pack.pos_y, 'a view pack position changed the package position')
    must(await sb.from('hg_views').delete().eq('id', view.id), 'delete view')
    viewId = null
    const left = must(await sb.from('hg_view_positions').select('item_id').eq('view_id', view.id), 'positions after delete')
    expect(left.length === 0, `${left.length} view positions survived the view delete`)
    const packLeft = must(await sb.from('hg_view_pack_positions').select('package_id').eq('view_id', view.id), 'pack positions after delete')
    expect(packLeft.length === 0, `${packLeft.length} view pack positions survived the view delete`)
    passed++
    scenario = '10 action edits'
    // a: a new action has no edit stamp
    const a10 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: itemId, body: 'first text', owner: heimir.user_id }).select('id, updated_at, updated_by').single(),
      'insert action 10',
    )
    expect(a10.updated_at === null && a10.updated_by === null, 'new action carries an edit stamp')
    // b: changing body stamps updated_at and updated_by and logs action.updated with fields
    must(await sb.from('hg_actions').update({ body: 'second text', owner: arni.user_id }).eq('id', a10.id), 'edit action')
    const e10 = must(await sb.from('hg_actions').select('updated_at, updated_by, done_at').eq('id', a10.id).single(), 'read edited')
    expect(e10.updated_by === me && e10.updated_at !== null && e10.done_at === null, 'edit stamp missing or done_at touched')
    const upd = (await readEvents()).filter((e) => e.kind === 'action.updated')
    expect(upd.length === 1 && JSON.stringify(upd[0].data.fields) === JSON.stringify(['body', 'owner']), `action.updated events ${JSON.stringify(upd)}`)
    // c: marking done after an edit works and logs action.done, not action.updated
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString() }).eq('id', a10.id).is('done_at', null), 'done after edit')
    const afterDone = await readEvents()
    expect(afterDone.filter((e) => e.kind === 'action.updated').length === 1, 'done_at change logged action.updated')
    expect(afterDone.filter((e) => e.kind === 'action.done').length >= 3, 'action.done missing after edit')
    // d: cancelling an open action sets done_at, cancelled, reason and logs action.cancelled
    const c10 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: itemId, body: 'to cancel', owner: heimir.user_id }).select('id').single(),
      'insert cancel target',
    )
    must(
      await sb.from('hg_actions').update({ done_at: new Date().toISOString(), cancelled: true, cancel_reason: 'planið breyttist' }).eq('id', c10.id).is('done_at', null),
      'cancel action',
    )
    const cRow = must(await sb.from('hg_actions').select('done_at, done_by, cancelled, cancel_reason').eq('id', c10.id).single(), 'read cancelled')
    expect(cRow.done_at && cRow.done_by === me && cRow.cancelled === true && cRow.cancel_reason === 'planið breyttist', `cancel row ${JSON.stringify(cRow)}`)
    const canc = (await readEvents()).filter((e) => e.kind === 'action.cancelled')
    expect(canc.length === 1 && canc[0].data.reason === 'planið breyttist', `action.cancelled events ${JSON.stringify(canc)}`)
    // e: cancelled cannot be flipped back by an update that keeps done_at
    must(await sb.from('hg_actions').update({ cancelled: false, cancel_reason: null }).eq('id', c10.id), 'flip cancelled')
    const kept10 = must(await sb.from('hg_actions').select('cancelled, cancel_reason').eq('id', c10.id).single(), 'read flipped')
    expect(kept10.cancelled === true && kept10.cancel_reason === 'planið breyttist', 'cancelled was flipped on a closed action')
    // f: a plan going done with only a cancelled action left closes the item (cancelled is closed)
    const fItem = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 10 f', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert item f',
    )
    extraItems.push(fItem.id)
    const fAct = must(await sb.from('hg_actions').insert({ project_id: projectId, item_id: fItem.id, body: 'gone', owner: heimir.user_id }).select('id').single(), 'insert action f')
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString(), cancelled: true }).eq('id', fAct.id), 'cancel action f')
    const fPlan = must(await sb.from('hg_plans').insert({ project_id: projectId, item_id: fItem.id, name: 'p', status: 'building' }).select('id').single(), 'insert plan f')
    must(await sb.from('hg_plans').update({ status: 'done' }).eq('id', fPlan.id), 'plan f done')
    const fRow = must(await sb.from('hg_items').select('status, closed_at').eq('id', fItem.id).single(), 'read item f')
    expect(fRow.status === 'done' && fRow.closed_at !== null, `item f is ${fRow.status}, expected done`)
    passed++
    scenario = '11 file replace'
    const put = (bytes, repoPath, id = itemId) =>
      putFile(sb, { projectId, itemId: id, userId: me, name: 'plan.md', bytes: Buffer.from(bytes), mime: 'text/markdown', repoPath })
    // a: first add, path normalised by the caller (the CLI), stored as given
    const a11 = await put('v1', 'docs/plan.md')
    smokeObjects.push(a11.file.storage_path)
    expect(a11.outcome === 'added' && a11.file.updated_at === null && a11.file.updated_by === null, `first add ${JSON.stringify(a11)}`)
    // b: other bytes replace in place: same id, new object, stamp, old object gone
    const b11 = await put('v2', 'docs/plan.md')
    smokeObjects.push(b11.file.storage_path)
    expect(b11.outcome === 'replaced' && b11.file.id === a11.file.id && b11.file.storage_path !== a11.file.storage_path, `replace ${JSON.stringify(b11)}`)
    expect(b11.file.updated_by === me && b11.file.updated_at !== null, 'replace stamp missing')
    const gone = await sb.storage.from('hg-files').download(a11.file.storage_path)
    expect(gone.error !== null, 'old object still in storage')
    // c: same bytes again write nothing
    const c11 = await put('v2', 'docs/plan.md')
    expect(c11.outcome === 'unchanged' && c11.file.storage_path === b11.file.storage_path, `unchanged ${JSON.stringify(c11)}`)
    // d: same size, other bytes: the compare reads bytes, not size
    const d11 = await put('v3', 'docs/plan.md')
    smokeObjects.push(d11.file.storage_path)
    expect(d11.outcome === 'replaced' && d11.file.storage_path !== b11.file.storage_path, 'same size other bytes was not replaced')
    expect((await sb.storage.from('hg-files').download(b11.file.storage_path)).error !== null, 'replaced object still in storage')
    // e: old object already gone by hand: the row is still updated
    must(await sb.storage.from('hg-files').remove([d11.file.storage_path]), 'remove by hand')
    const e11 = await put('v4', 'docs/plan.md')
    smokeObjects.push(e11.file.storage_path)
    expect(e11.outcome === 'replaced' && e11.file.id === a11.file.id, 'replace after a missing old object failed')
    // f: events: one file.added and three file.updated, all with this file_id
    const fe = (await readEvents()).filter((e) => e.data?.file_id === a11.file.id)
    expect(fe.filter((e) => e.kind === 'file.added').length === 1 && fe.filter((e) => e.kind === 'file.updated').length === 3, `file events ${JSON.stringify(countKinds(fe))}`)
    expect(fe.every((e) => e.data.name === 'plan.md'), 'file event without name')
    // g: a second row at the same path is refused by the index
    const dup = await sb.from('hg_files').insert({ project_id: projectId, item_id: itemId, name: 'plan.md', storage_path: `${projectId}/${itemId}/dup_plan.md`, size: 2, repo_path: 'docs/plan.md', uploaded_by: me })
    expect(dup.error?.code === '23505', `duplicate insert gave ${JSON.stringify(dup.error)}`)
    // h: the same path on another item is its own file, and files without a path still pile up
    const hItem = must(await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 11 h', status: 'parked', created_by: me }).select('id').single(), 'insert item h')
    extraItems.push(hItem.id)
    const h11 = await put('v1', 'docs/plan.md', hItem.id)
    smokeObjects.push(h11.file.storage_path)
    expect(h11.outcome === 'added' && h11.file.id !== a11.file.id, 'same path on another item was treated as the same file')
    const n1 = await put('x', null)
    smokeObjects.push(n1.file.storage_path)
    const n2 = await put('x', null)
    smokeObjects.push(n2.file.storage_path)
    expect(n1.outcome === 'added' && n2.outcome === 'added' && n1.file.id !== n2.file.id, 'files without a path were merged')
    passed++
    scenario = '12 file note'
    const putN = (bytes, note) =>
      putFile(sb, { projectId, itemId, userId: me, name: 'note.md', bytes: Buffer.from(bytes), mime: 'text/markdown', repoPath: 'docs/note.md', note })
    // a: add with a note
    const a12 = await putN('v1', 'Fyrsta lýsing')
    smokeObjects.push(a12.file.storage_path)
    expect(a12.outcome === 'added' && a12.file.note === 'Fyrsta lýsing', `add with note ${JSON.stringify(a12)}`)
    // b: replace without --note keeps it
    const b12 = await putN('v2', undefined)
    smokeObjects.push(b12.file.storage_path)
    expect(b12.outcome === 'replaced' && b12.file.note === 'Fyrsta lýsing', 'replace lost the note')
    // b2: replace with another note writes it
    const r12 = await putN('v3', 'Ný lýsing')
    smokeObjects.push(r12.file.storage_path)
    expect(r12.outcome === 'replaced' && r12.file.note === 'Ný lýsing' && r12.noteUpdated === true, `replace with note ${JSON.stringify(r12)}`)
    expect(r12.file.updated_at !== b12.file.updated_at, 'replace with a note did not move the stamp')
    // c: unchanged bytes with a new note write the note and nothing else
    const c12 = await putN('v3', 'Önnur lýsing')
    expect(c12.outcome === 'unchanged' && c12.noteUpdated === true && c12.file.note === 'Önnur lýsing', `unchanged note ${JSON.stringify(c12)}`)
    expect(c12.file.updated_at === r12.file.updated_at && c12.file.storage_path === r12.file.storage_path, 'a note write moved the stamp or the object')
    // d: setFileNote writes, no event, no stamp
    const ev12Before = (await readEvents()).filter((e) => e.data?.file_id === a12.file.id).length
    const d12 = await setFileNote(sb, a12.file.id, 'Þriðja lýsing')
    expect(d12.note === 'Þriðja lýsing' && d12.updated_at === r12.file.updated_at && d12.storage_path === r12.file.storage_path, 'setFileNote changed more than the note')
    const ev12After = (await readEvents()).filter((e) => e.data?.file_id === a12.file.id).length
    expect(ev12After === ev12Before, `a note write logged ${ev12After - ev12Before} events`)
    passed++
    scenario = '13 tags and keywords'
    const addTag13 = async (name) => {
      const row = must(await sb.from('hg_tags').insert({ project_id: projectId, name, created_by: me }).select('id, name').single(), `insert tag ${name}`)
      smokeTags.push(row.id)
      return row
    }
    const ta = await addTag13('smoke tag')
    const tb = await addTag13('smoke tag b')
    // a: canonical spelling and dedupe on write
    must(await sb.from('hg_items').update({ tags: ['Smoke Tag', 'SMOKE TAG', 'smoke tag b'] }).eq('id', itemId), 'set tags')
    let row13 = must(await sb.from('hg_items').select('tags, updated_at').eq('id', itemId).single(), 'read tags')
    expect(JSON.stringify(row13.tags) === JSON.stringify(['smoke tag', 'smoke tag b']), `tags after write ${JSON.stringify(row13.tags)}`)
    // b: a tag off the list is refused with 22023
    const bad13 = await sb.from('hg_items').update({ tags: ['smoke tag', 'ekki til'] }).eq('id', itemId)
    expect(bad13.error?.code === '22023' && /ekki til/.test(bad13.error.message), `off list tag gave ${JSON.stringify(bad13.error)}`)
    // c: rename moves no stamp and logs nothing
    const ev13Before = (await readEvents()).length
    const stamp13 = row13.updated_at
    must(await sb.rpc('hg_tag_rename', { p_tag: ta.id, p_name: 'smoke tag renamed' }), 'rename')
    row13 = must(await sb.from('hg_items').select('tags, updated_at').eq('id', itemId).single(), 'read after rename')
    expect(JSON.stringify(row13.tags) === JSON.stringify(['smoke tag renamed', 'smoke tag b']) && row13.updated_at === stamp13, `rename ${JSON.stringify(row13)}`)
    expect((await readEvents()).length === ev13Before, 'rename logged an event')
    // d: a view with this tag alone blocks delete
    const view13 = must(
      await sb.from('hg_views').insert({ project_id: projectId, name: 'smoke tag view', filter: { tones: [], packages: [], tags: ['smoke tag renamed'] }, created_by: me }).select('id').single(),
      'insert tag view',
    )
    tagViewId = view13.id
    const blocked13 = await sb.rpc('hg_tag_delete', { p_tag: ta.id })
    expect(blocked13.error?.code === '22023' && /smoke tag view/.test(blocked13.error.message), `delete with a view gave ${JSON.stringify(blocked13.error)}`)
    // e: merge rewrites the item and the view, drops the from row
    must(await sb.rpc('hg_tag_merge', { p_from: ta.id, p_into: tb.id }), 'merge')
    smokeTags = smokeTags.filter((id) => id !== ta.id)
    row13 = must(await sb.from('hg_items').select('tags, updated_at').eq('id', itemId).single(), 'read after merge')
    expect(JSON.stringify(row13.tags) === JSON.stringify(['smoke tag b']) && row13.updated_at === stamp13, `merge ${JSON.stringify(row13)}`)
    const view13After = must(await sb.from('hg_views').select('filter').eq('id', view13.id).single(), 'view after merge')
    expect(JSON.stringify(view13After.filter.tags) === JSON.stringify(['smoke tag b']), `view after merge ${JSON.stringify(view13After.filter)}`)
    const gone13 = must(await sb.from('hg_tags').select('id').eq('id', ta.id), 'from row')
    expect(gone13.length === 0, 'merge kept the from row')
    expect((await readEvents()).length === ev13Before, 'merge logged an event')
    // f: delete once the view has another tag
    must(await sb.from('hg_views').update({ filter: { tones: [], packages: [], tags: ['smoke tag b', 'smokes'] } }).eq('id', view13.id), 'widen view')
    must(await sb.rpc('hg_tag_delete', { p_tag: tb.id }), 'delete')
    smokeTags = []
    row13 = must(await sb.from('hg_items').select('tags, updated_at').eq('id', itemId).single(), 'read after delete')
    expect(row13.tags.length === 0 && row13.updated_at === stamp13, `delete ${JSON.stringify(row13)}`)
    expect((await readEvents()).length === ev13Before, 'delete logged an event')
    // g: review focus 2, a rename that collides ignoring case is refused
    const tc = await addTag13('smoke tag c')
    const td = await addTag13('smoke tag d')
    const dup13 = await sb.rpc('hg_tag_rename', { p_tag: tc.id, p_name: 'SMOKE TAG D' })
    expect(dup13.error?.code === '23505', `case collision gave ${JSON.stringify(dup13.error)}`)
    void td
    // h: review focus 3, keywords move no stamp and log nothing
    must(await sb.from('hg_items').update({ keywords: ['social media', 'efni'] }).eq('id', itemId), 'set keywords')
    row13 = must(await sb.from('hg_items').select('keywords, updated_at').eq('id', itemId).single(), 'read keywords')
    expect(JSON.stringify(row13.keywords) === JSON.stringify(['social media', 'efni']) && row13.updated_at === stamp13, `keywords ${JSON.stringify(row13)}`)
    expect((await readEvents()).length === ev13Before, 'keywords logged an event')
    passed++
    scenario = '14 zones'
    const stamp14 = (await readItem()).updated_at
    // a: insert with created_by stamped from the signed in user
    const z = must(
      await sb.from('hg_zones').insert({ project_id: projectId, title: 'smoke zone', color: 'coral', pos_x: 10, pos_y: 20, w: 200, h: 150, created_by: heimir.user_id }).select('id, created_by, color').single(),
      'insert zone',
    )
    zoneId = z.id
    expect(z.created_by === me, `zone created_by is ${z.created_by}, expected signed in user`)
    // b: review focus 3, a size under the minimum is refused
    const small14 = await sb.from('hg_zones').update({ w: 100 }).eq('id', zoneId)
    expect(small14.error?.code === '23514', `small zone gave ${JSON.stringify(small14.error)}`)
    const badColor14 = await sb.from('hg_zones').update({ color: '#ff0000' }).eq('id', zoneId)
    expect(badColor14.error?.code === '23514', `hex colour gave ${JSON.stringify(badColor14.error)}`)
    // c: review focus 2, a position in a view leaves hg_zones alone
    const v14 = must(await sb.from('hg_views').insert({ project_id: projectId, name: 'smoke zone view', filter: {}, created_by: me }).select('id').single(), 'insert zone view')
    zoneViewIds.push(v14.id)
    must(await sb.from('hg_view_zone_positions').upsert({ project_id: projectId, view_id: v14.id, zone_id: zoneId, pos_x: 500, pos_y: 600 }, { onConflict: 'view_id,zone_id' }), 'upsert zone position')
    const zAfter = must(await sb.from('hg_zones').select('pos_x, pos_y').eq('id', zoneId).single(), 'zone after view position')
    expect(zAfter.pos_x === 10 && zAfter.pos_y === 20, `view position moved the zone to ${zAfter.pos_x}, ${zAfter.pos_y}`)
    // d: deleting the view drops its zone positions
    must(await sb.from('hg_views').delete().eq('id', v14.id), 'delete zone view')
    zoneViewIds = []
    const left14 = must(await sb.from('hg_view_zone_positions').select('zone_id').eq('view_id', v14.id), 'positions after view delete')
    expect(left14.length === 0, `${left14.length} zone positions survived the view delete`)
    // e: deleting the zone drops its positions, and no item stamp moved
    const v14b = must(await sb.from('hg_views').insert({ project_id: projectId, name: 'smoke zone view b', filter: {}, created_by: me }).select('id').single(), 'insert zone view b')
    zoneViewIds.push(v14b.id)
    must(await sb.from('hg_view_zone_positions').upsert({ project_id: projectId, view_id: v14b.id, zone_id: zoneId, pos_x: 1, pos_y: 2 }, { onConflict: 'view_id,zone_id' }), 'upsert zone position b')
    must(await sb.from('hg_zones').delete().eq('id', zoneId), 'delete zone')
    zoneId = null
    const left14b = must(await sb.from('hg_view_zone_positions').select('zone_id').eq('view_id', v14b.id), 'positions after zone delete')
    expect(left14b.length === 0, `${left14b.length} zone positions survived the zone delete`)
    expect((await readItem()).updated_at === stamp14, 'a zone write touched the item updated_at')
    passed++
    scenario = '15 loadBoard pages'
    // Read only. metta holds more than 1000 rulings, so one request cannot return them all.
    const LISTS15 = { hg_plans: 'plans', hg_files: 'files', hg_questions: 'questions', hg_actions: 'actions', hg_rulings: 'rulings', hg_comments: 'comments', hg_reads: 'reads', hg_tags: 'tags', hg_zones: 'zones' }
    const before15 = {}
    for (const t of Object.keys(LISTS15)) {
      const r = await sb.from(t).select('*', { count: 'exact', head: true }).eq('project_id', projectId)
      if (r.error) throw new Fail(`count ${t}: ${r.error.message}`)
      expect(typeof r.count === 'number', `count ${t}: the server gave no count`)
      before15[t] = r.count
    }
    expect(before15.hg_rulings > 1000, `metta holds ${before15.hg_rulings} rulings, this scenario needs more than 1000`)
    const board15 = await loadBoard(sb, projectId)
    for (const [t, key] of Object.entries(LISTS15)) {
      // Others may add rows while this runs, so never fewer than the count taken first. A row deleted in that moment fails the run: run it again.
      expect(board15[key].length >= before15[t], `loadBoard gave ${board15[key].length} ${key}, the table holds ${before15[t]}`)
    }
    const ids15 = new Set(board15.rulings.map((r) => r.id))
    expect(ids15.size === board15.rulings.length, `loadBoard gave ${board15.rulings.length - ids15.size} rulings twice`)
    passed++
    scenario = '16 snooze and answers'
    // The signed in user is the service user, so every close here is the service user's own.
    expect(me === claude.user_id, 'the smoke user is not the service user')
    const item16 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 16', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert item 16',
    )
    extraItems.push(item16.id)
    const events16 = async () =>
      must(await sb.from('hg_events').select('kind, data').eq('item_id', item16.id).order('created_at'), 'events 16')
    const readItem16 = async () =>
      must(await sb.from('hg_items').select('status, waiting_on, updated_at, updated_by, snoozed_until, snooze_reason').eq('id', item16.id).single(), 'read item 16')
    const readAct16 = async (id) =>
      must(await sb.from('hg_actions').select('done_at, answer, answer_text, handled_at, handled_by, snoozed_until, snooze_reason, updated_at').eq('id', id).single(), 'read action 16')
    // a: a yes/no action cannot close without an answer
    const a16 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: item16.id, kind: 'yesno', title: 'Má þetta standa?', body: 'b', owner: heimir.user_id }).select('id').single(),
      'insert action 16',
    )
    const noAnswer = await sb.from('hg_actions').update({ done_at: new Date().toISOString() }).eq('id', a16.id)
    expect(noAnswer.error && noAnswer.error.message.includes('hg_actions_closed_answer_check'), `close without answer: ${noAnswer.error?.message ?? 'no error'}`)
    // b: closing with an answer keeps it, the service user's close counts as handled, action.done carries the answer
    must(
      await sb.from('hg_actions').update({ done_at: new Date().toISOString(), answer: 'yes', answer_text: 'með fyrirvara' }).eq('id', a16.id),
      'close with answer',
    )
    const b16 = await readAct16(a16.id)
    expect(b16.answer === 'yes' && b16.answer_text === 'með fyrirvara' && b16.handled_at !== null && b16.snoozed_until === null, `closed action ${JSON.stringify(b16)}`)
    const done16 = (await events16()).filter((e) => e.kind === 'action.done').at(-1)
    expect(done16 && done16.data.answer === 'yes' && done16.data.answer_text === 'með fyrirvara', `action.done event ${JSON.stringify(done16)}`)
    // c: the service user's own close never moves the card
    expect((await readItem16()).waiting_on === heimir.user_id, 'the service user close moved the card')
    // c2: the answer on a closed action is frozen
    must(await sb.from('hg_actions').update({ answer: 'no' }).eq('id', a16.id), 'rewrite answer')
    expect((await readAct16(a16.id)).answer === 'yes', 'the answer of a closed action changed')
    // d: reopening clears the answer and the handled stamp
    must(await sb.from('hg_actions').update({ done_at: null }).eq('id', a16.id), 'reopen action 16')
    const d16 = await readAct16(a16.id)
    expect(d16.answer === null && d16.answer_text === null && d16.handled_at === null, `reopened action ${JSON.stringify(d16)}`)
    // e: a title edit stamps updated_at and logs action.updated with fields ['title']
    must(await sb.from('hg_actions').update({ title: 'Ný fyrirsögn' }).eq('id', a16.id), 'edit title')
    expect((await readAct16(a16.id)).updated_at !== null, 'title edit left updated_at null')
    const upd16 = (await events16()).filter((e) => e.kind === 'action.updated').at(-1)
    expect(upd16 && JSON.stringify(upd16.data.fields) === JSON.stringify(['title']), `action.updated event ${JSON.stringify(upd16)}`)
    // f: a card snooze is silent (updated_at and updated_by unchanged) and logs item.snoozed
    const f16before = await readItem16()
    must(await sb.from('hg_items').update({ snoozed_until: '2099-01-01', snooze_reason: 'Bíður RV' }).eq('id', item16.id), 'snooze item 16')
    const f16 = await readItem16()
    expect(f16.updated_at === f16before.updated_at && f16.updated_by === f16before.updated_by, `card snooze moved the stamp ${JSON.stringify(f16before)} to ${JSON.stringify(f16)}`)
    expect(f16.snoozed_until === '2099-01-01', `snoozed_until ${f16.snoozed_until}`)
    const sn16 = (await events16()).filter((e) => e.kind === 'item.snoozed')
    expect(sn16.length === 1 && sn16[0].data.until === '2099-01-01' && sn16[0].data.reason === 'Bíður RV', `item.snoozed events ${JSON.stringify(sn16)}`)
    // g: a snoozed new action does not wake the card and logs no action.snoozed; an open one wakes it
    const g16 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: item16.id, body: 'later', owner: heimir.user_id, snoozed_until: '2099-01-01' }).select('id').single(),
      'insert snoozed action',
    )
    expect((await readItem16()).snoozed_until === '2099-01-01', 'a snoozed action woke the card')
    expect((await events16()).filter((e) => e.kind === 'action.snoozed').length === 0, 'an insert logged action.snoozed')
    must(await sb.from('hg_actions').insert({ project_id: projectId, item_id: item16.id, body: 'now', owner: heimir.user_id }).select('id').single(), 'insert open action')
    const g16item = await readItem16()
    expect(g16item.snoozed_until === null && g16item.snooze_reason === null, `an open action did not wake the card ${JSON.stringify(g16item)}`)
    expect((await events16()).filter((e) => e.kind === 'item.woken').length === 1, 'item.woken missing after the wake')
    // h: moving the card clears its snooze
    must(await sb.from('hg_items').update({ snoozed_until: '2099-01-01', snooze_reason: 'aftur' }).eq('id', item16.id), 'snooze item 16 again')
    must(await sb.from('hg_items').update({ waiting_on: arni.user_id }).eq('id', item16.id), 'move item 16')
    expect((await readItem16()).snoozed_until === null, 'a move kept the card snooze')
    // i: waking an action logs action.woken, and the reason never outlives the snooze
    must(await sb.from('hg_actions').update({ snoozed_until: null }).eq('id', g16.id), 'wake action')
    expect((await events16()).filter((e) => e.kind === 'action.woken').length === 1, 'action.woken missing')
    must(await sb.from('hg_actions').update({ snoozed_until: '2099-02-01', snooze_reason: 'x' }).eq('id', g16.id), 'snooze action')
    must(await sb.from('hg_actions').update({ snoozed_until: null }).eq('id', g16.id), 'wake action again')
    expect((await readAct16(g16.id)).snooze_reason === null, 'snooze_reason outlived the snooze')
    passed++
    scenario = '17 action threads'
    // The smoke user is the service user, so every message here is the service user's.
    const item17 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 17', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert item 17',
    )
    extraItems.push(item17.id)
    const a17 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: item17.id, kind: 'check', title: 'smoke 17 a', body: 'b', owner: heimir.user_id }).select('id').single(),
      'insert action a17',
    )
    const b17 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: item17.id, kind: 'check', title: 'smoke 17 b', body: 'b', owner: heimir.user_id }).select('id').single(),
      'insert action b17',
    )
    // a: a message in an action lands on the action's card, off any module
    const q17 = must(
      await sb.from('hg_comments').insert({ project_id: projectId, action_id: a17.id, body: 'spurning', asks: true, user_id: me }).select('id, item_id, module_id, asks').single(),
      'insert question 17',
    )
    expect(q17.item_id === item17.id && q17.module_id === null && q17.asks === true, `question 17 ${JSON.stringify(q17)}`)
    // b: a question needs an action
    const b17ask = await sb.from('hg_comments').insert({ project_id: projectId, item_id: item17.id, body: 'x', asks: true, user_id: me })
    expect(b17ask.error && b17ask.error.message.includes('hg_comments_asks_check'), `asks without action: ${b17ask.error?.message ?? 'no error'}`)
    // c: an action that does not exist is refused
    const c17 = await sb.from('hg_comments').insert({ project_id: projectId, action_id: crypto.randomUUID(), body: 'x', user_id: me })
    expect(c17.error, 'a message on a missing action was accepted')
    // d: a reply names a message of its own thread only
    const cb17 = must(
      await sb.from('hg_comments').insert({ project_id: projectId, action_id: b17.id, body: 'annað', user_id: me }).select('id').single(),
      'insert comment on b17',
    )
    const d17 = await sb.from('hg_comments').insert({ project_id: projectId, action_id: a17.id, body: 'svar', reply_to: cb17.id, user_id: me })
    expect(d17.error && d17.error.message.includes('reply_to is not a message of this thread'), `reply across threads: ${d17.error?.message ?? 'no error'}`)
    // e: a reply keeps reply_to, and action_id, asks and reply_to are frozen on update
    const e17 = must(
      await sb.from('hg_comments').insert({ project_id: projectId, action_id: a17.id, body: 'svar', reply_to: q17.id, user_id: me }).select('id, reply_to').single(),
      'insert reply 17',
    )
    expect(e17.reply_to === q17.id, `reply 17 ${JSON.stringify(e17)}`)
    must(await sb.from('hg_comments').update({ asks: true, action_id: b17.id, reply_to: null }).eq('id', e17.id), 'rewrite reply 17')
    const e17after = must(await sb.from('hg_comments').select('asks, action_id, reply_to').eq('id', e17.id).single(), 'read reply 17')
    expect(e17after.asks === false && e17after.action_id === a17.id && e17after.reply_to === q17.id, `rewritten reply 17 ${JSON.stringify(e17after)}`)
    // f: comment.added carries action_id and asks in an action, nothing on a plain card comment
    const comments17 = async () =>
      must(await sb.from('hg_events').select('kind, data').eq('item_id', item17.id).order('created_at'), 'events 17').filter((e) => e.kind === 'comment.added')
    const f17 = await comments17()
    // in order: q17 (a), cb17 (d), the reply (e)
    expect(f17.length === 3, `comment.added events ${JSON.stringify(f17)}`)
    expect(f17[0].data.action_id === a17.id && f17[0].data.asks === true, `question event ${JSON.stringify(f17[0])}`)
    expect(f17[2].data.action_id === a17.id && !('asks' in f17[2].data), `reply event ${JSON.stringify(f17[2])}`)
    must(await sb.from('hg_comments').insert({ project_id: projectId, item_id: item17.id, body: 'spjall', user_id: me }), 'insert card comment 17')
    const plain17 = (await comments17()).at(-1)
    expect(plain17 && Object.keys(plain17.data).length === 0, `card comment event ${JSON.stringify(plain17)}`)
    // g: reopened_at cannot be written, and is stamped when a closed action reopens
    const readReopened17 = async () =>
      must(await sb.from('hg_actions').select('reopened_at').eq('id', a17.id).single(), 'read a17').reopened_at
    expect((await readReopened17()) === null, 'a new action has reopened_at')
    must(await sb.from('hg_actions').update({ reopened_at: new Date().toISOString() }).eq('id', a17.id), 'write reopened_at')
    expect((await readReopened17()) === null, 'a caller wrote reopened_at')
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString() }).eq('id', a17.id), 'close a17')
    must(await sb.from('hg_actions').update({ done_at: null }).eq('id', a17.id), 'reopen a17')
    expect((await readReopened17()) !== null, 'reopening left reopened_at null')
    // h: deleting the question clears reply_to on its reply (on delete set null survives the freeze)
    const h17 = must(await sb.from('hg_comments').delete().eq('id', q17.id).select('id'), 'delete question 17')
    expect(h17.length === 1, `deleting question 17 removed ${h17.length} rows`)
    const h17reply = must(await sb.from('hg_comments').select('reply_to').eq('id', e17.id).single(), 'read reply 17 after delete')
    expect(h17reply.reply_to === null, `reply 17 still names a deleted question ${JSON.stringify(h17reply)}`)
    // i: a thread message cannot be moved to another card
    const other17 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 17 other', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert other item 17',
    )
    extraItems.push(other17.id)
    must(await sb.from('hg_comments').update({ item_id: other17.id }).eq('id', e17.id), 'move reply 17')
    const i17 = must(await sb.from('hg_comments').select('item_id').eq('id', e17.id).single(), 'read moved reply 17')
    expect(i17.item_id === item17.id, `reply 17 moved to ${i17.item_id}`)
    // j: reopened_at cannot be supplied on insert (the action goes with item17 in cleanup)
    const j17 = must(
      await sb.from('hg_actions').insert({ project_id: projectId, item_id: item17.id, kind: 'check', title: 'smoke 17 j', body: 'b', owner: heimir.user_id, reopened_at: new Date().toISOString() }).select('reopened_at').single(),
      'insert action with reopened_at',
    )
    expect(j17.reopened_at === null, `an insert wrote reopened_at ${j17.reopened_at}`)
    passed++
    scenario = '18 outside wait'
    const item18 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 18', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert item 18',
    )
    extraItems.push(item18.id)
    const events18 = async () =>
      must(await sb.from('hg_events').select('kind, data').eq('item_id', item18.id).order('created_at'), 'events 18')
    const readItem18 = async () =>
      must(await sb.from('hg_items').select('status, waiting_on, updated_at, updated_by, snoozed_until, snooze_reason, waits_for').eq('id', item18.id).single(), 'read item 18')
    // a: a snooze that names who it waits on is silent and puts the name in item.snoozed
    const a18before = await readItem18()
    must(await sb.from('hg_items').update({ snoozed_until: '2099-01-01', snooze_reason: 'Tilboð sent', waits_for: 'Karen hjá Brynju' }).eq('id', item18.id), 'snooze item 18 with waits_for')
    const a18 = await readItem18()
    expect(a18.updated_at === a18before.updated_at && a18.updated_by === a18before.updated_by, `waits_for moved the stamp ${JSON.stringify(a18before)} to ${JSON.stringify(a18)}`)
    expect(a18.waits_for === 'Karen hjá Brynju', `waits_for ${JSON.stringify(a18.waits_for)}`)
    const sn18 = (await events18()).filter((e) => e.kind === 'item.snoozed').at(-1)
    expect(sn18 && sn18.data.waits_for === 'Karen hjá Brynju' && sn18.data.until === '2099-01-01', `item.snoozed event ${JSON.stringify(sn18)}`)
    // b: a name over 80 characters, or only spaces, is refused
    const b18long = await sb.from('hg_items').update({ waits_for: 'x'.repeat(81) }).eq('id', item18.id)
    expect(b18long.error && b18long.error.message.includes('hg_items_waits_for_check'), `81 characters: ${b18long.error?.message ?? 'no error'}`)
    const b18blank = await sb.from('hg_items').update({ waits_for: ' ' }).eq('id', item18.id)
    expect(b18blank.error && b18blank.error.message.includes('hg_items_waits_for_check'), `a blank name: ${b18blank.error?.message ?? 'no error'}`)
    // c: waking the card clears the name with the reason
    must(await sb.from('hg_items').update({ snoozed_until: null }).eq('id', item18.id), 'wake item 18')
    const c18 = await readItem18()
    expect(c18.waits_for === null && c18.snooze_reason === null, `wake kept the name ${JSON.stringify(c18)}`)
    // d: a plain snooze over a named one clears the name
    must(await sb.from('hg_items').update({ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }).eq('id', item18.id), 'snooze item 18 named')
    must(await sb.from('hg_items').update({ snoozed_until: '2099-02-01', snooze_reason: null, waits_for: null }).eq('id', item18.id), 'snooze item 18 plain')
    const d18 = await readItem18()
    expect(d18.waits_for === null && d18.snoozed_until === '2099-02-01', `plain snooze ${JSON.stringify(d18)}`)
    // e: moving the card clears the snooze and the name
    must(await sb.from('hg_items').update({ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }).eq('id', item18.id), 'snooze item 18 named again')
    must(await sb.from('hg_items').update({ status: 'ready', waiting_on: null }).eq('id', item18.id), 'move item 18')
    const e18 = await readItem18()
    expect(e18.snoozed_until === null && e18.waits_for === null, `a move kept the snooze ${JSON.stringify(e18)}`)
    passed++
    scenario = '19 owner move'
    const insertItem19 = async (fields, what) => {
      const row = must(
        await sb.from('hg_items').insert({ project_id: projectId, created_by: me, ...fields }).select('id').single(),
        what,
      )
      extraItems.push(row.id)
      return row
    }
    const insertAction19 = async (id, title) =>
      must(
        await sb.from('hg_actions').insert({ project_id: projectId, item_id: id, kind: 'check', title, body: 'b', owner: heimir.user_id }).select('id').single(),
        `insert action ${title}`,
      )
    const readItem19 = async (id) =>
      must(await sb.from('hg_items').select('status, waiting_on, snoozed_until, waits_for').eq('id', id).single(), 'read item 19')
    const setOwner19 = async (id, owner, what) =>
      must(await sb.from('hg_actions').update({ owner }).eq('id', id), what)
    // a: the old owner still owns another open action, so the card stays
    const item19 = await insertItem19({ title: 'smoke 19', status: 'waiting', waiting_on: heimir.user_id }, 'insert item 19')
    const a19 = await insertAction19(item19.id, 'smoke 19 a')
    const b19 = await insertAction19(item19.id, 'smoke 19 b')
    await setOwner19(a19.id, arni.user_id, 'move a19 to Árni')
    const a19item = await readItem19(item19.id)
    expect(a19item.waiting_on === heimir.user_id, `the card moved while Heimir still owns b19 ${JSON.stringify(a19item)}`)
    // b: the last open action of the old owner moves, the card follows and logs the ball move
    await setOwner19(b19.id, arni.user_id, 'move b19 to Árni')
    const b19item = await readItem19(item19.id)
    expect(b19item.waiting_on === arni.user_id, `the card did not follow the action ${JSON.stringify(b19item)}`)
    const move19 = must(
      await sb.from('hg_events').select('kind, data').eq('item_id', item19.id).order('created_at'),
      'events 19',
    ).filter((e) => e.kind === 'item.status').at(-1)
    expect(
      move19 && move19.data.waiting_on === arni.user_id && move19.data.waiting_on_from === heimir.user_id,
      `item.status event ${JSON.stringify(move19)}`,
    )
    // c: an unanswered question to the old owner keeps the card
    must(
      await sb.from('hg_questions').insert({ project_id: projectId, item_id: item19.id, body: 'q19', asked_by: me, asked_to: arni.user_id }),
      'insert question 19',
    )
    await setOwner19(a19.id, heimir.user_id, 'move a19 back to Heimir')
    await setOwner19(b19.id, heimir.user_id, 'move b19 back to Heimir')
    const c19item = await readItem19(item19.id)
    expect(c19item.waiting_on === arni.user_id, `the card moved while Árni has an unanswered question ${JSON.stringify(c19item)}`)
    // d: a card snoozed by its own day is left alone, snooze and name kept
    const item19d = await insertItem19({ title: 'smoke 19 d', status: 'waiting', waiting_on: heimir.user_id }, 'insert item 19 d')
    const d19 = await insertAction19(item19d.id, 'smoke 19 d')
    must(
      await sb.from('hg_items').update({ snoozed_until: '2099-01-01', waits_for: 'Karen hjá Brynju' }).eq('id', item19d.id),
      'snooze item 19 d',
    )
    await setOwner19(d19.id, arni.user_id, 'move d19 to Árni')
    const d19item = await readItem19(item19d.id)
    expect(
      d19item.waiting_on === heimir.user_id && d19item.snoozed_until === '2099-01-01' && d19item.waits_for === 'Karen hjá Brynju',
      `a snoozed card moved ${JSON.stringify(d19item)}`,
    )
    // e: a card that is not waiting is left alone
    const item19e = await insertItem19({ title: 'smoke 19 e', status: 'ready' }, 'insert item 19 e')
    const e19 = await insertAction19(item19e.id, 'smoke 19 e')
    await setOwner19(e19.id, arni.user_id, 'move e19 to Árni')
    const e19item = await readItem19(item19e.id)
    expect(e19item.status === 'ready' && e19item.waiting_on === null, `a ready card moved ${JSON.stringify(e19item)}`)
    // f: a closed action moves nothing (the service user's close moves nothing either, scenario 16)
    const item19f = await insertItem19({ title: 'smoke 19 f', status: 'waiting', waiting_on: heimir.user_id }, 'insert item 19 f')
    const f19 = await insertAction19(item19f.id, 'smoke 19 f')
    must(await sb.from('hg_actions').update({ done_at: new Date().toISOString(), done_by: me }).eq('id', f19.id), 'close f19')
    await setOwner19(f19.id, arni.user_id, 'move f19 to Árni')
    const f19item = await readItem19(item19f.id)
    expect(f19item.waiting_on === heimir.user_id, `a closed action moved the card ${JSON.stringify(f19item)}`)
    passed++
    scenario = '20 chat pictures'
    // No object is uploaded: the rows are enough for the triggers, as in scenario 11 step g.
    const item20 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 20', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert item 20',
    )
    extraItems.push(item20.id)
    const other20 = must(
      await sb.from('hg_items').insert({ project_id: projectId, title: 'smoke 20 other', status: 'waiting', waiting_on: heimir.user_id, created_by: me }).select('id').single(),
      'insert other item 20',
    )
    extraItems.push(other20.id)
    // an empty body is accepted: a message may be only pictures
    const c20 = must(
      await sb.from('hg_comments').insert({ project_id: projectId, item_id: item20.id, body: '', user_id: me }).select('id').single(),
      'insert message 20',
    )
    const o20 = must(
      await sb.from('hg_comments').insert({ project_id: projectId, item_id: other20.id, body: 'x', user_id: me }).select('id').single(),
      'insert other message 20',
    )
    const pic20 = (extra) => ({
      project_id: projectId,
      item_id: item20.id,
      name: 'skjaskot.png',
      storage_path: projectId + '/' + item20.id + '/' + crypto.randomUUID() + '_skjaskot.png',
      size: 3,
      mime: 'image/png',
      uploaded_by: me,
      ...extra,
    })
    const events20 = async () =>
      must(await sb.from('hg_events').select('kind, data').eq('item_id', item20.id).order('created_at'), 'events 20')
    // a: a picture of a message logs no file.added, only its message's comment.added
    const a20 = must(
      await sb.from('hg_files').insert(pic20({ comment_id: c20.id })).select('id, comment_id, item_id').single(),
      'insert picture 20',
    )
    expect(a20.comment_id === c20.id, `picture 20 ${JSON.stringify(a20)}`)
    const a20ev = countKinds(await events20())
    expect(!a20ev['file.added'] && a20ev['comment.added'] === 1, `picture events ${JSON.stringify(a20ev)}`)
    // b: a plain file still logs file.added with its id
    const b20 = must(await sb.from('hg_files').insert(pic20()).select('id').single(), 'insert file 20')
    const b20added = (await events20()).filter((e) => e.kind === 'file.added')
    expect(b20added.length === 1 && b20added[0].data.file_id === b20.id, `file.added events ${JSON.stringify(b20added)}`)
    // c: a message on another card is refused
    const c20err = await sb.from('hg_files').insert(pic20({ comment_id: o20.id }))
    expect(c20err.error && c20err.error.message.includes('comment_id is not a message on this card'), `message of another card: ${c20err.error?.message ?? 'no error'}`)
    // d: a message that does not exist is refused
    const d20err = await sb.from('hg_files').insert(pic20({ comment_id: crypto.randomUUID() }))
    expect(d20err.error && d20err.error.message.includes('comment_id is not a message of this project'), `missing message: ${d20err.error?.message ?? 'no error'}`)
    // e: a picture never has a repo_path
    const e20err = await sb.from('hg_files').insert(pic20({ comment_id: c20.id, repo_path: 'docs/x.png' }))
    expect(e20err.error && e20err.error.message.includes('hg_files_comment_check'), `picture with a repo_path: ${e20err.error?.message ?? 'no error'}`)
    // f: comment_id is frozen, a picture stays on its card, a document never becomes a picture
    const readFile20 = async (id) =>
      must(await sb.from('hg_files').select('comment_id, item_id').eq('id', id).single(), 'read file 20')
    const f20aRows = must(await sb.from('hg_files').update({ comment_id: null, item_id: other20.id }).eq('id', a20.id).select('id'), 'rewrite picture 20')
    expect(f20aRows.length === 1, `rewriting picture 20 reached ${f20aRows.length} rows`)
    const f20a = await readFile20(a20.id)
    expect(f20a.comment_id === c20.id && f20a.item_id === item20.id, `rewritten picture 20 ${JSON.stringify(f20a)}`)
    const f20bRows = must(await sb.from('hg_files').update({ comment_id: c20.id }).eq('id', b20.id).select('id'), 'rewrite file 20')
    expect(f20bRows.length === 1, `rewriting file 20 reached ${f20bRows.length} rows`)
    const f20b = await readFile20(b20.id)
    expect(f20b.comment_id === null, `a document became a picture ${JSON.stringify(f20b)}`)
    // g: a new object under a picture logs no file.updated
    const g20path = projectId + '/' + item20.id + '/' + crypto.randomUUID() + '_skjaskot.png'
    const g20rows = must(await sb.from('hg_files').update({ storage_path: g20path }).eq('id', a20.id).select('id'), 'replace picture 20')
    expect(g20rows.length === 1, `replacing picture 20 reached ${g20rows.length} rows`)
    const g20 = must(await sb.from('hg_files').select('storage_path').eq('id', a20.id).single(), 'read picture 20 after replace')
    expect(g20.storage_path === g20path, `picture 20 storage_path ${JSON.stringify(g20)}`)
    const g20ev = countKinds(await events20())
    expect(!g20ev['file.updated'], `picture replace events ${JSON.stringify(g20ev)}`)
    // h: deleting the message takes its picture with it and leaves the document
    const h20 = must(await sb.from('hg_comments').delete().eq('id', c20.id).select('id'), 'delete message 20')
    expect(h20.length === 1, `deleting message 20 removed ${h20.length} rows`)
    const h20a = must(await sb.from('hg_files').select('id').eq('id', a20.id), 'read picture 20 after delete')
    expect(h20a.length === 0, 'the picture outlived its message')
    const h20b = must(await sb.from('hg_files').select('id').eq('id', b20.id), 'read file 20 after delete')
    expect(h20b.length === 1, 'deleting the message took the document')
    passed++
    scenario = '21 plan prompt and needs'
    {
      const oItem = await newItem({ status: 'parked' })
      const planA = await addPlan(oItem)
      const planB = await addPlan(oItem)
      const fresh = must(await sb.from('hg_plans').select('prompt, needs, hold').eq('id', planB).single(), 'read new plan')
      expect(fresh.prompt === null && fresh.hold === null && Array.isArray(fresh.needs) && fresh.needs.length === 0, `a new plan has prompt ${fresh.prompt}, hold ${fresh.hold} and needs ${JSON.stringify(fresh.needs)}`)
      const eventsOf = async () => must(await sb.from('hg_events').select('id').eq('item_id', oItem), 'events of the order item').length
      const before = await eventsOf()
      const itemBefore = must(await sb.from('hg_items').select('status, updated_at').eq('id', oItem).single(), 'read order item')
      must(await sb.from('hg_plans').update({ prompt: 'Lotuheiti: smoke', needs: [planA], hold: 'Stopp' }).eq('id', planB), 'write prompt, needs and hold')
      const row = must(await sb.from('hg_plans').select('prompt, needs, hold, status').eq('id', planB).single(), 'read plan back')
      expect(row.prompt === 'Lotuheiti: smoke' && row.hold === 'Stopp' && row.needs.length === 1 && row.needs[0] === planA, `prompt, hold and needs read back as ${row.prompt}, ${row.hold}, ${JSON.stringify(row.needs)}`)
      expect(row.status === 'todo', `a prompt write moved the plan to ${row.status}`)
      expect((await eventsOf()) === before, 'a prompt and needs write logged an event')
      const itemAfter = must(await sb.from('hg_items').select('status, updated_at').eq('id', oItem).single(), 'read order item again')
      expect(itemAfter.status === itemBefore.status && itemAfter.updated_at === itemBefore.updated_at, 'a prompt and needs write touched the item')
      must(await sb.from('hg_plans').update({ prompt: null, needs: [], hold: null }).eq('id', planB), 'clear prompt, needs and hold')
      const cleared = must(await sb.from('hg_plans').select('prompt, needs, hold').eq('id', planB).single(), 'read cleared plan')
      expect(cleared.prompt === null && cleared.hold === null && cleared.needs.length === 0, 'prompt, needs and hold did not clear')
    }
    passed++
  } finally {
    // runs even on failure so nothing is left behind
    if (smokeTags.length) {
      const d = await sb.from('hg_tags').delete().in('id', smokeTags).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_tags ids ${smokeTags.join(', ')}: ${d.error.message}`)
      else {
        const left = smokeTags.filter((id) => !d.data?.some((r) => r.id === id))
        if (left.length) console.error(`cleanup left hg_tags ids ${left.join(', ')} (deleted ${smokeTags.length - left.length} of ${smokeTags.length}), leaked`)
      }
    }
    if (zoneId) {
      const d = await sb.from('hg_zones').delete().eq('id', zoneId).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_zones id ${zoneId}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_zones id ${zoneId}`)
    }
    for (const id of zoneViewIds) {
      const d = await sb.from('hg_views').delete().eq('id', id).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_views id ${id}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_views id ${id}`)
    }
    if (tagViewId) {
      const d = await sb.from('hg_views').delete().eq('id', tagViewId).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_views id ${tagViewId}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_views id ${tagViewId}`)
    }
    if (viewId) {
      const d = await sb.from('hg_views').delete().eq('id', viewId).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_views id ${viewId}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_views id ${viewId}`)
    }
    if (itemId) {
      const d = await sb.from('hg_items').delete().eq('id', itemId).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_items id ${itemId}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_items id ${itemId}`)
    }
    for (const id of extraItems) {
      const d = await sb.from('hg_items').delete().eq('id', id).select('id')
      if (d.error) console.error(`cleanup failed, leaked hg_items id ${id}: ${d.error.message}`)
      else if (!d.data?.length) console.error(`cleanup deleted nothing, leaked hg_items id ${id}`)
    }
    if (smokeObjects.length) {
      const r = await sb.storage.from('hg-files').remove(smokeObjects)
      if (r.error) console.error(`cleanup failed, leaked hg-files objects ${smokeObjects.join(', ')}: ${r.error.message}`)
    }
  }

  scenario = '6 cascade'
  for (const t of ['hg_items', 'hg_questions', 'hg_actions', 'hg_reads', 'hg_events']) {
    const col = t === 'hg_items' ? 'id' : 'item_id'
    const r = must(await sb.from(t).select('*').eq(col, itemId), `check ${t}`)
    expect(r.length === 0, `${t} still has ${r.length} rows`)
  }
  passed++
} catch (e) {
  failure = e
}

if (sb) await sb.auth.signOut()
if (failure) {
  console.log(`FAIL ${scenario}: ${failure.message}`)
  process.exit(1)
}
console.log(`ok ${passed}/${TOTAL}`)
