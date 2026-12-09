import { randomUUID } from 'node:crypto'
import { storagePathOk } from './mirror.mjs'
import { idRange, pickOne, storagePath, validateUpload } from './write.mjs'

// Database and storage writes of the CLI (ruling R5): item create and the seed
// script call the same functions. Every function takes a signed in client from
// getClient(), so RLS applies, and throws an Error with a short Icelandic
// message followed by the Supabase message after a colon.
//
// Triggers (migrations 0003, 0004) stamp authors from auth.uid(), set
// updated_at and closed_at, log hg_events and move an item to waiting on the
// service user when its last question is answered. These functions do not
// repeat that work. The not null author columns (created_by, asked_by,
// uploaded_by, user_id) are sent on insert like the web does; the trigger
// overwrites them with auth.uid() anyway.

export const FILES_BUCKET = 'hg-files'
const SIGNED_URL_SECONDS = 600

const TABLE = {
  item: 'hg_items',
  question: 'hg_questions',
  action: 'hg_actions',
  plan: 'hg_plans',
  file: 'hg_files',
  comment: 'hg_comments',
}

function fail(message, error) {
  throw new Error(error ? `${message}: ${error.message}` : message)
}

// One row of a project by full uuid or unique prefix (ruling R15).
export async function findById(client, kind, projectId, input, columns = '*') {
  const { lo, hi } = idRange(input)
  const { data, error } = await client
    .from(TABLE[kind])
    .select(columns)
    .eq('project_id', projectId)
    .gte('id', lo)
    .lte('id', hi)
    .limit(2)
  if (error) fail('Gat ekki flett upp auðkenninu', error)
  return pickOne(data ?? [], input, kind)
}

export async function listParticipants(client, projectId) {
  const { data, error } = await client.from('hg_participants').select('*').eq('project_id', projectId)
  if (error) fail('Gat ekki sótt þátttakendur', error)
  return data ?? []
}

export async function listModules(client, projectId) {
  const { data, error } = await client.from('hg_modules').select('*').eq('project_id', projectId)
  if (error) fail('Gat ekki sótt módúla', error)
  return data ?? []
}

// Unanswered questions and open actions of one item, for guardClose.
export async function openWork(client, itemId) {
  const [questions, actions] = await Promise.all([
    client.from('hg_questions').select('id, item_id, answer').eq('item_id', itemId).is('answer', null),
    client.from('hg_actions').select('id, item_id, done_at').eq('item_id', itemId).is('done_at', null),
  ])
  if (questions.error) fail('Gat ekki sótt spurningar verksins', questions.error)
  if (actions.error) fail('Gat ekki sótt handtök verksins', actions.error)
  return { questions: questions.data ?? [], actions: actions.data ?? [] }
}

// input: projectId, userId, title, and optionally body, summary, moduleId,
// tags, status, waitingOn, pos {x, y}, sourceRef, nextStep, nextPrompt.
export async function createItem(client, input) {
  const row = {
    project_id: input.projectId,
    title: input.title,
    body: input.body ?? null,
    summary: input.summary ?? null,
    module_id: input.moduleId ?? null,
    tags: input.tags ?? [],
    keywords: input.keywords ?? [],
    status: input.status ?? 'new',
    waiting_on: input.waitingOn ?? null,
    source_ref: input.sourceRef ?? null,
    next_step: input.nextStep ?? null,
    next_prompt: input.nextPrompt ?? null,
    created_by: input.userId,
    ...(input.pos ? { pos_x: Math.round(input.pos.x), pos_y: Math.round(input.pos.y) } : {}),
  }
  const { data, error } = await client.from('hg_items').insert(row).select('*').single()
  if (error || !data) fail('Gat ekki stofnað verkið', error)
  return data
}

export async function updateItem(client, id, patch) {
  const { data, error } = await client.from('hg_items').update(patch).eq('id', id).select('*')
  if (error) fail('Gat ekki vistað verkið', error)
  if (!data?.length) fail('Verkið fannst ekki eða þú hefur ekki aðgang að því.')
  return data[0]
}

// A box grown to hold a card the CLI placed in it. The size is shared by
// every view; the position is never written from here.
export async function resizeZone(client, id, h) {
  const { data, error } = await client.from('hg_zones').update({ h: Math.round(h) }).eq('id', id).select('id')
  if (error) fail('Gat ekki stækkað kassann', error)
  if (!data?.length) fail('Kassinn fannst ekki eða þú hefur ekki aðgang að honum.')
}

export async function askQuestion(client, { projectId, itemId, userId, askedTo, body }) {
  const { data, error } = await client
    .from('hg_questions')
    .insert({ project_id: projectId, item_id: itemId, body, asked_to: askedTo ?? null, asked_by: userId })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað spurninguna', error)
  return data
}

// Only an unanswered question takes an answer; the web keeps answered ones
// read only. The trigger stamps answered_by and answered_at.
export async function answerQuestion(client, id, answer) {
  const { data, error } = await client
    .from('hg_questions')
    .update({ answer })
    .eq('id', id)
    .is('answer', null)
    .select('*')
  if (error) fail('Gat ekki vistað svarið', error)
  if (!data?.length) fail('Spurningunni hefur þegar verið svarað.')
  return data[0]
}

// fields: the 0018 columns from actionFields (title, kind, advice, snooze).
export async function addAction(client, { projectId, itemId, owner, body, payload, fields }) {
  const { data, error } = await client
    .from('hg_actions')
    .insert({ project_id: projectId, item_id: itemId, owner, body, payload: payload ?? null, ...(fields ?? {}) })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað handtakið', error)
  return data
}

// The trigger stamps done_by. fields: the answer columns from doneFields.
export async function markActionDone(client, id, fields = {}) {
  const { data, error } = await client
    .from('hg_actions')
    .update({ done_at: new Date().toISOString(), ...fields })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki merkt handtakið lokið', error)
  if (!data?.length) fail('Handtakið er þegar merkt lokið.')
  return data[0]
}

// Fixes an open action. The trigger (0012) stamps updated_at and updated_by
// when body, owner or payload change. A closed action is never edited.
export async function updateAction(client, id, patch) {
  const { data, error } = await client
    .from('hg_actions')
    .update(patch)
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki breytt handtakinu', error)
  if (!data?.length) fail('Handtakið er lokað.')
  return data[0]
}

// Closes an open action that no longer applies. The trigger (0012) only accepts
// cancelled and cancel_reason when done_at goes from null to set in the same
// update, so all three are sent together.
export async function cancelAction(client, id, reason) {
  const { data, error } = await client
    .from('hg_actions')
    .update({ done_at: new Date().toISOString(), cancelled: true, cancel_reason: reason ?? null })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki fellt handtakið niður', error)
  if (!data?.length) fail('Handtakið er lokað.')
  return data[0]
}

// Snooze and wake (0018). Only an open action is snoozed or woken.
export async function snoozeAction(client, id, until, reason) {
  const { data, error } = await client
    .from('hg_actions')
    .update({ snoozed_until: until, snooze_reason: reason })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki frestað handtakinu', error)
  if (!data?.length) fail('Handtakið er lokað.')
  return data[0]
}

export async function wakeAction(client, id) {
  const { data, error } = await client
    .from('hg_actions')
    .update({ snoozed_until: null, snooze_reason: null })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki tekið handtakið upp', error)
  if (!data?.length) fail('Handtakið er lokað.')
  return data[0]
}

// Only an item still on someone's plate is snoozed: not parked, done or dropped.
export async function snoozeItem(client, id, until, reason, waitsFor = null) {
  const { data, error } = await client
    .from('hg_items')
    .update({ snoozed_until: until, snooze_reason: reason, waits_for: waitsFor })
    .eq('id', id)
    .in('status', ['new', 'waiting', 'ready', 'building'])
    .select('*')
  if (error) fail('Gat ekki frestað verkinu', error)
  if (!data?.length) fail('Verkið er lokað eða í bið, því verður ekki frestað.')
  return data[0]
}

export async function wakeItem(client, id) {
  const { data, error } = await client
    .from('hg_items')
    .update({ snoozed_until: null, snooze_reason: null, waits_for: null })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki tekið verkið upp', error)
  if (!data?.length) fail('Verkið fannst ekki eða þú hefur ekki aðgang að því.')
  return data[0]
}

// Marks a closed action as handled. The 0018 trigger already stamps
// handled_at when the service user closes or cancels one, so those are refused.
export async function ackAction(client, id) {
  const { data, error } = await client
    .from('hg_actions')
    .update({ handled_at: new Date().toISOString() })
    .eq('id', id)
    .not('done_at', 'is', null)
    .is('handled_at', null)
    .select('*')
  if (error) fail('Gat ekki merkt handtakið unnið', error)
  if (!data?.length) fail('Handtakið er opið eða þegar merkt unnið.')
  return data[0]
}

// A new plan goes after the item's other plans.
export async function addPlan(client, { projectId, itemId, name, path, status, prompt, needs, hold }) {
  const { data: last, error: lastError } = await client
    .from('hg_plans')
    .select('position')
    .eq('item_id', itemId)
    .order('position', { ascending: false })
    .limit(1)
  if (lastError) fail('Gat ekki sótt plön verksins', lastError)
  const position = last?.length ? last[0].position + 1 : 0
  const { data, error } = await client
    .from('hg_plans')
    .insert({
      project_id: projectId,
      item_id: itemId,
      name,
      path: path ?? null,
      status: status ?? 'todo',
      position,
      prompt: prompt ?? null,
      needs: needs ?? [],
      hold: hold ?? null,
    })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað planið', error)
  return data
}

// patch: any of status, name, path, prompt, needs, hold.
export async function updatePlan(client, id, patch) {
  const { data, error } = await client.from('hg_plans').update(patch).eq('id', id).select('*')
  if (error) fail('Gat ekki vistað planið', error)
  if (!data?.length) fail('Planið fannst ekki eða þú hefur ekki aðgang að því.')
  return data[0]
}

// The plans of one card, in card order.
export async function listPlans(client, itemId) {
  const { data, error } = await client
    .from('hg_plans')
    .select('*')
    .eq('item_id', itemId)
    .order('position')
    .order('created_at')
    .order('id')
  if (error) fail('Gat ekki sótt plön verksins', error)
  return data ?? []
}

export async function addRuling(client, { projectId, planId, code, body, cost }) {
  const { data, error } = await client
    .from('hg_rulings')
    .insert({ project_id: projectId, plan_id: planId, code, body, cost: cost ?? null })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað úrskurðinn', error)
  return data
}

export async function addComment(client, { projectId, itemId, userId, body }) {
  const { data, error } = await client
    .from('hg_comments')
    .insert({ project_id: projectId, item_id: itemId, body, user_id: userId })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki vistað athugasemdina', error)
  return data
}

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

// One tag on the project's list. The unique index on lower(name) refuses a
// name already there, in any case.
export async function addTag(client, { projectId, userId, name }) {
  const { data, error } = await client
    .from('hg_tags')
    .insert({ project_id: projectId, name, created_by: userId })
    .select('*')
    .single()
  if (error?.code === '23505') fail('Taggið er þegar á listanum.')
  if (error || !data) fail('Gat ekki bætt tagginu við', error)
  return data
}

// Same rules as uploadFile in src/vinnubord/lib/api.ts: validateUpload, a
// unique key under <project>/<item>/, upsert false (there is no storage UPDATE
// policy), and the object is removed again if the hg_files row fails. note is
// the one sentence description (normalizeNote), undefined and null store null.
export async function uploadFile(client, { projectId, itemId, userId, name, bytes, mime, repoPath, note }) {
  const check = validateUpload({ name, size: bytes.length })
  if (!check.ok) throw new Error(`${name}: ${check.reason}`)

  const path = storagePath(projectId, itemId, randomUUID(), name)
  const { error: uploadError } = await client.storage
    .from(FILES_BUCKET)
    .upload(path, bytes, { contentType: mime ?? 'application/octet-stream', upsert: false })
  if (uploadError) fail(`Gat ekki hlaðið ${name} upp`, uploadError)

  const { data, error } = await client
    .from('hg_files')
    .insert({
      project_id: projectId,
      item_id: itemId,
      name,
      storage_path: path,
      size: bytes.length,
      mime: mime ?? null,
      repo_path: repoPath ?? null,
      note: note ?? null,
      uploaded_by: userId,
    })
    .select('*')
    .single()
  if (error || !data) {
    await client.storage.from(FILES_BUCKET).remove([path])
    if (error?.code === '23505') fail('Skjalið er þegar til, keyrðu skipunina aftur')
    fail(`Gat ekki skráð ${name}`, error)
  }
  return data
}

// file add with --repo-path (0014): the same repo path on the same item is the
// same file. No path, or no row at that path: uploadFile. Same bytes as the
// stored object: nothing is written. Otherwise the new object goes up under a
// new key, the row is updated (the triggers stamp updated_at and log
// file.updated) and the old object is removed; a failed update removes the
// new object again, a failed remove of the old one only warns.
// note: undefined leaves the row's note as it is (a replace without --note keeps
// it), a string or null writes it. Same bytes with another note write only the
// note, which neither stamps nor logs (0014 triggers watch storage_path only).
export async function putFile(client, input) {
  const { projectId, itemId, name, bytes, mime, repoPath, note } = input
  if (!repoPath) return { file: await uploadFile(client, input), outcome: 'added', noteUpdated: false }

  const { data: row, error: findError } = await client
    .from('hg_files')
    .select('*')
    .eq('item_id', itemId)
    .eq('repo_path', repoPath)
    .maybeSingle()
  if (findError) fail(`Gat ekki flett upp ${repoPath}`, findError)
  if (!row) return { file: await uploadFile(client, input), outcome: 'added', noteUpdated: false }

  // An old storage_path outside this item's folder is never read or removed
  // (same rule as the mirror): the row is still replaced, the object is left.
  const oldOk = storagePathOk(row, projectId, itemId)
  if (oldOk && Number(row.size) === bytes.length) {
    let old = null
    try {
      old = await downloadFile(client, row.storage_path)
    } catch {
      // A missing or unreadable old object counts as different bytes.
    }
    if (old && Buffer.compare(old, bytes) === 0) {
      if (note === undefined || note === row.note) return { file: row, outcome: 'unchanged', noteUpdated: false }
      return { file: await setFileNote(client, row.id, note), outcome: 'unchanged', noteUpdated: true }
    }
  }

  const check = validateUpload({ name, size: bytes.length })
  if (!check.ok) throw new Error(`${name}: ${check.reason}`)

  const path = storagePath(projectId, itemId, randomUUID(), name)
  const { error: uploadError } = await client.storage
    .from(FILES_BUCKET)
    .upload(path, bytes, { contentType: mime ?? 'application/octet-stream', upsert: false })
  if (uploadError) fail(`Gat ekki hlaðið ${name} upp`, uploadError)

  const patch = { name, storage_path: path, size: bytes.length, mime: mime ?? null }
  // Only a given note is written, so a missing --note never clears the old one.
  if (note !== undefined) patch.note = note
  const { data, error } = await client
    .from('hg_files')
    .update(patch)
    .eq('id', row.id)
    // A concurrent replace that got there first changed storage_path, so this
    // update matches no row and fails instead of orphaning the other object.
    .eq('storage_path', row.storage_path)
    .select('*')
    .single()
  if (error || !data) {
    await client.storage.from(FILES_BUCKET).remove([path])
    fail(`Gat ekki uppfært ${name}`, error)
  }

  if (!oldOk) {
    console.error(`Viðvörun: gamla eintakið ${row.storage_path} er ekki í möppu verksins og var ekki fjarlægt.`)
  } else {
    const { error: removeError } = await client.storage.from(FILES_BUCKET).remove([row.storage_path])
    if (removeError) console.error(`Viðvörun: gamla eintakið ${row.storage_path} var ekki fjarlægt: ${removeError.message}`)
  }
  return { file: data, outcome: 'replaced', noteUpdated: note !== undefined && note !== row.note }
}

// file set --note: writes only the note. No trigger stamps or logs it.
export async function setFileNote(client, fileId, note) {
  const { data, error } = await client.from('hg_files').update({ note }).eq('id', fileId).select('*').single()
  if (error || !data) fail('Gat ekki uppfært lýsinguna', error)
  return data
}

// Bytes of a stored file through a short lived signed URL.
export async function downloadFile(client, storagePath) {
  const { data, error } = await client.storage.from(FILES_BUCKET).createSignedUrl(storagePath, SIGNED_URL_SECONDS)
  if (error || !data) fail('Gat ekki opnað skrána', error)
  const res = await fetch(data.signedUrl)
  if (!res.ok) fail(`Gat ekki sótt skrána (HTTP ${res.status}).`)
  return Buffer.from(await res.arrayBuffer())
}

export async function pushBundle(client, projectId, text) {
  const { data, error } = await client
    .from('hg_projects')
    .update({ context_bundle: text, context_bundle_at: new Date().toISOString() })
    .eq('id', projectId)
    .select('id, context_bundle_at')
  if (error) fail('Gat ekki vistað samhengið', error)
  if (!data?.length) fail('Verkefnið fannst ekki eða þú hefur ekki aðgang að því.')
  return data[0]
}
