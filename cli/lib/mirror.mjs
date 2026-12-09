import { createHash } from 'node:crypto'
import { KIND_LABEL, answerText } from './actions.mjs'
import { GENITIVE, isUnhandled, oneLine, partsOf, shortId, statusMarkdown } from './format.mjs'
import { dayOf, isSnoozed, itemSnooze } from './snooze.mjs'
import { PLAN_NAMES, STATUS_NAMES, isOpen } from './status.mjs'
import { askOf, pendingAsks, serviceIdOf, threadsByAction } from './thread.mjs'
import { hasPrompt, joinNames, orderLine, planShort, planStates, usesOrder } from './planOrder.mjs'
import { documentFiles, messageText, pictureLines, picturesByComment } from './files.mjs'

// Pure side of huginn sync: which items and files go into docs/huginn, under
// which names, what item.md says and what needs writing. No fs and no
// Supabase here; cli/lib/sync.mjs reads the folder and writes the plan.
//
// Rulings R6, R7, R8 and R18 of plan 3:
// - Storage objects never change (no storage UPDATE policy, unique paths), so a
//   copied file with the same size on disk is skipped without a download.
//   Rendered markdown compares sha256, a pointer compares its storage_path.
// - Size only decides: under MIRROR_MAX_BYTES a file is copied, otherwise it
//   gets <name>.pointer.json and stays in Storage.
// - Files with repo_path already live in the repo and are only listed.
// - Board items plus done items closed in the last DONE_WINDOW_DAYS days.
//   Dropped items are not mirrored. Nothing is ever deleted.

export const MIRROR_MAX_BYTES = 10 * 1024 * 1024
export const DONE_WINDOW_DAYS = 30
export const STATUS_FILE = 'STATUS.md'
export const ITEM_FILE = 'item.md'
export const HISTORY_FILE = 'saga.md'
export const BODY_WARN_CHARS = 15000
export const POINTER_SUFFIX = '.pointer.json'

const SLUG_MAX = 60
const NAME_MAX = 100
const ID_SUFFIX = 6
const CLOSED_LINE_MAX = 140
const DAY_MS = 24 * 60 * 60 * 1000

// The line above the open plans of a card that uses the order.
const ORDER_LINE = {
  one: 'Má byggja núna',
  many: 'Má byggja núna, samhliða',
  beside: 'Má byggja núna, samhliða því sem er í byggingu',
}

const SLUG_MAP = { á: 'a', ð: 'd', é: 'e', í: 'i', ó: 'o', ú: 'u', ý: 'y', þ: 'th', æ: 'ae', ö: 'o' }
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g
// Windows refuses these in a file name, and / and \ are separators.
const RESERVED_CHARS = /[<>:"/\\|?*]/g
// Windows device names, also with an extension (con.txt).
const DEVICE_NAMES = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/i

// ---------- small helpers ----------

export function sha256(data) {
  return createHash('sha256').update(data).digest('hex')
}

function stampValue(stamp) {
  const ms = Date.parse(stamp ?? '')
  return Number.isNaN(ms) ? 0 : ms
}

function iso(stamp) {
  const ms = Date.parse(stamp ?? '')
  return Number.isNaN(ms) ? oneLine(stamp) : new Date(ms).toISOString()
}

function byId(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

function byCreated(a, b) {
  return stampValue(a.created_at) - stampValue(b.created_at) || byId(a, b)
}

// Lowercase letters and digits of the id, so the suffix is safe in a path.
function idPart(id, length = ID_SUFFIX) {
  return String(id ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, length)
}

// Text that keeps its line breaks: CRLF and CR become LF, tabs four spaces,
// every other control character is removed, trailing blank space trimmed.
function multiLine(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '')
    .replace(/[ \n]+$/, '')
    .replace(/^\n+/, '')
}

// A fenced block whose fence is longer than any backtick run in the text, so
// the text cannot close it.
function fenced(text) {
  const body = multiLine(text)
  const longest = Math.max(0, ...(body.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}text\n${body}\n${fence}`
}

function person(userId, participants) {
  const p = participants.find((x) => x.user_id === userId)
  return p ? `${oneLine(p.display_name)} (${oneLine(p.short)})` : '?'
}

// ---------- names ----------

// Lowercase, Icelandic letters mapped, anything else a dash, at most 60
// characters, then the first 6 characters of the id so the slug is unique.
export function itemSlug(item) {
  let base = ''
  for (const ch of String(item.title ?? '').toLowerCase()) {
    if (SLUG_MAP[ch]) base += SLUG_MAP[ch]
    else if (/[a-z0-9]/.test(ch)) base += ch
    else base += '-'
  }
  base = base.replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, SLUG_MAX).replace(/-$/, '')
  const id = idPart(item.id)
  return base ? `${base}-${id}` : id
}

// A file name from the database made safe to write: no separators, no parent
// references, no Windows reserved characters or device names, no leading dot
// (a .gitignore from Huginn must not steer git), no trailing dot or space.
export function safeFileName(name) {
  let safe = String(name ?? '')
    .normalize('NFC')
    .replace(CONTROL_CHARS, '')
    .replace(RESERVED_CHARS, '_')
    .trim()
    .replace(/[. ]+$/, '')
    .replace(/^\.+/, (dots) => '_'.repeat(dots.length))
  if (!safe) safe = 'skra'
  if (DEVICE_NAMES.test(safe)) safe = `_${safe}`
  if (safe.length > NAME_MAX) {
    const dot = safe.lastIndexOf('.')
    const ext = dot > 0 && safe.length - dot <= 20 ? safe.slice(dot) : ''
    safe = safe.slice(0, NAME_MAX - ext.length).replace(/[. ]+$/, '') + ext
  }
  return safe
}

// "mynd.png" becomes "mynd-abcdef.png", "README" becomes "README-abcdef".
function withSuffix(name, suffix) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-${suffix}${name.slice(dot)}` : `${name}-${suffix}`
}

// ---------- what is mirrored ----------

export function itemsToMirror(data, now) {
  const from = now - DONE_WINDOW_DAYS * DAY_MS
  return (data.items ?? []).filter(
    (i) => isOpen(i) || (i.status === 'done' && i.closed_at && stampValue(i.closed_at) >= from),
  )
}

// One warning per open item whose description has outgrown BODY_WARN_CHARS.
// The tool never cuts a description, the session that works on the item does.
export function bodyWarnings(data, now) {
  return itemsToMirror(data, now)
    .filter((i) => isOpen(i) && multiLine(i.body).length > BODY_WARN_CHARS)
    .sort(byCreated)
    .map(
      (i) =>
        `Lýsing verks #${shortId(i.id)} er ${multiLine(i.body).length} stafir, viðmiðið er ${BODY_WARN_CHARS}. Styttu kafla um lokin plön í eina línu með slóð á framvinduskjalið.`,
    )
}

// Cards that break the rule of the board: a person waited on always has an
// action or a question on the card. A waiting card the service user created
// that waits on a person with neither is warned about, unless it is snoozed. A
// card a person created is theirs to leave as they like. A parked card carries
// nothing open. Sorted by the creation of the card, then id.
export function boardWarnings(data, today) {
  const participants = data.participants ?? []
  const actions = data.actions ?? []
  const questions = data.questions ?? []
  const service = participants.find((p) => p.is_service)
  const openActions = (item) => actions.filter((a) => a.item_id === item.id && !a.done_at)
  const openQuestions = (item) => questions.filter((q) => q.item_id === item.id && (q.answer === null || q.answer === undefined))
  const card = (item) => `Spjaldið "${oneLine(item.title)}" #${shortId(item.id)}`
  const out = []
  for (const item of [...(data.items ?? [])].sort(byCreated)) {
    if (isOpen(item) && item.status !== 'parked') {
      const itemPlans = plansOf(item, data.plans ?? [])
      if (usesOrder(itemPlans)) {
        const states = planStates(itemPlans)
        for (const plan of itemPlans) {
          if (states.get(plan.id)?.kind === 'open' && !hasPrompt(plan)) {
            out.push(`${card(item)}: ${oneLine(planShort(plan.name))} má byggja en ber ekkert prompt. Skrifaðu það með plan set --prompt-file, eða stöðvaðu planið með --hold.`)
          }
        }
      }
    }
    if (item.status === 'waiting' && item.waiting_on) {
      const p = participants.find((x) => x.user_id === item.waiting_on)
      if (!p || p.is_service || !service || item.created_by !== service.user_id) continue
      if (openActions(item).some((a) => a.owner === p.user_id)) continue
      if (openQuestions(item).some((q) => q.asked_to === p.user_id)) continue
      if (itemSnooze(item, actions, questions, today) !== null) continue
      const name = GENITIVE[p.short] ?? oneLine(p.display_name)
      out.push(`${card(item)} bíður ${name} án handtaks eða spurningar til hans. Skrifaðu handtak eða færðu spjaldið.`)
    } else if (item.status === 'parked' && (openActions(item).length || openQuestions(item).length)) {
      out.push(`${card(item)} er í bið en ber opið handtak eða ósvaraða spurningu.`)
    }
  }
  return out
}

// The last segment uploads produce: a uuid, an underscore, then
// storageSafeName(name), which only keeps A-Z, a-z, 0-9, dot, underscore and
// dash (src/vinnubord/lib/upload.ts and its copy in write.mjs).
const STORAGE_TAIL = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}_[A-Za-z0-9._-]+$/

// Uploads store a file at <project id>/<item id>/<uuid>_<safe name>. A row
// whose storage_path is anything else is never downloaded: a participant
// could otherwise point a row at another project's object, and a user in both
// projects would copy it into this repo. The tail must be exactly one segment
// matching STORAGE_TAIL, so %, ?, #, / and \ (which the Storage HTTP layer
// could decode or reinterpret) never get through.
export function storagePathOk(file, projectId, itemId) {
  const path = String(file.storage_path ?? '')
  const prefix = `${projectId}/${itemId}/`
  if (!projectId || !itemId || !path.startsWith(prefix)) return false
  return STORAGE_TAIL.test(path.slice(prefix.length))
}

export const BAD_STORAGE_PATH = 'Storage slóð skrárinnar er ekki í möppu verkefnisins og verksins, skráin var ekki sótt.'

// file get: the storage path of a row, or an error when it is not in the
// folder of its own project and card (the rule of the mirror).
export function fetchablePath(file, projectId) {
  if (!storagePathOk(file, projectId, file.item_id)) throw new Error(BAD_STORAGE_PATH)
  return file.storage_path
}

// Where each file of an item goes. kind: 'copy' (written next to item.md),
// 'pointer' (name is the pointer file), 'repo' (already in the repo, only
// listed) or 'invalid' (storage_path fails storagePathOk, never downloaded).
// The earlier file by created_at keeps a name; a later one that clashes with
// it, with item.md or with saga.md, ignoring case, gets the id suffix.
// A picture in a chat message (comment_id) is no file of the item here: never listed, never copied.
export function fileTargets(item, files, projectId) {
  const used = new Set([ITEM_FILE, HISTORY_FILE])
  const out = []
  for (const file of documentFiles(files).filter((f) => f.item_id === item.id).sort(byCreated)) {
    if (file.repo_path) {
      out.push({ file, kind: 'repo', name: null })
      continue
    }
    const kind = !storagePathOk(file, projectId, item.id) ? 'invalid' : file.size < MIRROR_MAX_BYTES ? 'copy' : 'pointer'
    const local = (n) => (kind === 'pointer' ? `${n}${POINTER_SUFFIX}` : n)
    let name = safeFileName(file.name)
    for (const suffix of [idPart(file.id), idPart(file.id, Infinity)]) {
      if (!used.has(local(name).toLowerCase())) break
      name = withSuffix(safeFileName(file.name), suffix)
    }
    used.add(local(name).toLowerCase())
    out.push({ file, kind, name: local(name) })
  }
  return out
}

// ---------- item.md and saga.md ----------

function fileLine({ file, kind, name }) {
  const note = file.note ? ` (${oneLine(file.note)})` : ''
  const head = `- ${oneLine(file.name)} #${shortId(file.id)}${note}, ${Number(file.size) || 0} bæti`
  const stamp = file.updated_at ? ` (uppfært ${iso(file.updated_at)})` : ''
  if (kind === 'repo') return `${head}: í repoinu, ${oneLine(file.repo_path)}${stamp}`
  if (kind === 'pointer') return `${head}: í Storage, bendiskrá ${name}${stamp}`
  if (kind === 'invalid') return `${head}: ekki sótt, Storage slóðin er utan verksins${stamp}`
  return `${head}: afrit í möppunni, ${name}${stamp}`
}

function day(stamp) {
  return iso(stamp).slice(0, 10)
}

// One line of text, cut at max characters with three dots.
function clip(text, max) {
  const line = oneLine(text)
  const chars = Array.from(line)
  return chars.length > max ? `${chars.slice(0, max).join('').trimEnd()}...` : line
}

function plansOf(item, plans) {
  return plans.filter((p) => p.item_id === item.id).sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || byId(a, b))
}

function closedActionsOf(item, actions) {
  return actions.filter((a) => a.item_id === item.id && a.done_at).sort(byCreated)
}

function actionState(a) {
  return a.cancelled ? 'fellt niður' : a.done_at ? 'lokið' : 'opið'
}

// yesno and text actions carry an answer once closed, check actions do not.
function hasAnswer(a) {
  return !a.cancelled && (a.kind === 'yesno' || a.kind === 'text')
}

// The answer as one line: a text answer alone, a yesno answer as answerText.
function answerOf(a) {
  return a.kind === 'text' ? oneLine(a.answer_text) : answerText(a, oneLine)
}

// "2026-12-14, Bíður RV", the reason only when there is one.
function snoozeText(until, reason) {
  const why = oneLine(reason)
  return `${oneLine(until)}${why ? `, ${why}` : ''}`
}

// "- #a2, lokið 2026-10-31 af Árni (Á), svar: Nei, af því, óunnið, ósvöruð spurning í þræði: Má þetta standa?"
function closedLine(a, participants, thread = [], serviceId = null) {
  const answer = hasAnswer(a) ? `, svar: ${answerOf(a)}` : ''
  const asked = isUnhandled(a) && pendingAsks(a, thread, serviceId).length > 0 ? ', ósvöruð spurning í þræði' : ''
  const mark = isUnhandled(a) ? `, óunnið${asked}` : ''
  const text = clip(partsOf(a).title, CLOSED_LINE_MAX)
  return `- #${shortId(a.id)}, ${actionState(a)} ${day(a.done_at)} af ${person(a.done_by, participants)}${answer}${mark}${text ? `: ${text}` : ''}`
}

// A plan with its rulings: an open plan in item.md, a done one in saga.md.
// `open` is given only by item.md: { state } is the PlanState on a card that
// uses the order, null on any other card. saga.md passes nothing.
function planBlock(plan, rulings, open = null) {
  const lines = [`### ${oneLine(plan.name)}`, '']
  if (open) lines.push(`- Auðkenni: ${shortId(plan.id)}`)
  lines.push(`- Staða: ${PLAN_NAMES[plan.status] ?? oneLine(plan.status)}`)
  if (plan.path) lines.push(`- Slóð: ${oneLine(plan.path)}`)
  const state = open?.state ?? null
  if (state?.kind === 'open') lines.push('- Röð: má byggja núna')
  else if (state?.kind === 'waiting') lines.push(`- Röð: bíður ${joinNames(state.on.map(oneLine), 'og')}`)
  else if (state?.kind === 'held') lines.push(`- Stöðvað: ${oneLine(state.reason)}`)
  if (state) {
    if (hasPrompt(plan)) lines.push(`- Prompt: skráð, huginn plan prompt ${shortId(plan.id)}`)
    else if (state.kind === 'open') lines.push('- Prompt: vantar')
  }
  lines.push('')
  const planRulings = rulings.filter((r) => r.plan_id === plan.id).sort(byCreated)
  if (planRulings.length) {
    lines.push('Úrskurðir:', '')
    for (const r of planRulings) {
      const notes = []
      if (r.cost) notes.push(`kostnaður: ${oneLine(r.cost)}`)
      if (r.reversed) notes.push('snúið við')
      const note = notes.length ? ` (${notes.join(', ')})` : ''
      lines.push(`- ${oneLine(r.code)}${note}: ${oneLine(r.body)}`)
    }
    lines.push('')
  }
  return lines
}

// The thread of an action, for item.md and saga.md. Empty when there is none.
// A question carries its id because comment reply --to takes it.
function threadLines(thread, participants, serviceId, pictures = new Map()) {
  if (!thread.length) return []
  const lines = ['Spjall í handtakinu:', '']
  for (const c of thread) {
    const pics = pictures.get(c.id) ?? []
    const [first = '', ...rest] = multiLine(c.body).split('\n')
    const ask = c.asks && c.user_id !== serviceId ? ` (spurning) #${shortId(c.id)}` : ''
    lines.push(`- ${iso(c.created_at)} ${person(c.user_id, participants)}${ask}:${messageText(first, pics)}`)
    for (const line of rest) lines.push(line ? `  ${line}` : '')
    lines.push(...pictureLines(pics, '  '))
  }
  lines.push('')
  return lines
}

// An action with its text: an open one in item.md with its payload, a closed
// one in saga.md with the length of the payload instead of the payload. The
// snooze line only while the snooze runs on today (0018 never clears the day).
function actionBlock(a, participants, withPayload, today, thread = [], serviceId = null, pictures = new Map()) {
  const lines = [`### Handtak #${shortId(a.id)}, ${actionState(a)}`, '']
  lines.push(`- Eigandi: ${person(a.owner, participants)}`)
  if (a.kind && a.kind !== 'check') lines.push(`- Gerð: ${KIND_LABEL[a.kind] ?? oneLine(a.kind)}`)
  if (oneLine(a.title)) lines.push(`- Fyrirsögn: ${oneLine(a.title)}`)
  if (!a.done_at && isSnoozed(a.snoozed_until ?? null, today)) lines.push(`- Frestað til: ${snoozeText(a.snoozed_until, a.snooze_reason)}`)
  if (askOf(a, thread, serviceId).length > 0) lines.push('- Spurt: bíður svars Claude')
  if (a.created_at) lines.push(`- Stofnað: ${iso(a.created_at)}`)
  if (a.updated_at) lines.push(`- Breytt: ${iso(a.updated_at)}, af ${person(a.updated_by, participants)}`)
  if (a.cancelled) {
    const reason = oneLine(a.cancel_reason)
    lines.push(`- Fellt niður: ${iso(a.done_at)}, af ${person(a.done_by, participants)}${reason ? `, ástæða: ${reason}` : ''}`)
  } else if (a.done_at) {
    lines.push(`- Lokið: ${iso(a.done_at)}, af ${person(a.done_by, participants)}`)
    if (hasAnswer(a)) lines.push(`- Svar: ${answerOf(a)}`)
  }
  lines.push('')
  if (multiLine(a.body)) lines.push(multiLine(a.body), '')
  if (oneLine(a.advice)) lines.push(`Ráðlegging: ${multiLine(a.advice)}`, '')
  const payload = multiLine(a.payload)
  if (payload && withPayload) lines.push(fenced(a.payload), '')
  if (payload && !withPayload) lines.push(`Kóði: ${payload.length} stafir, ekki speglaður. Hann er í Huginn (huginn pull --json, actions, payload).`, '')
  lines.push(...threadLines(thread, participants, serviceId, pictures))
  return lines
}

// item.md: what is open on the item. A done plan and a closed action are one
// line each, their full text is in saga.md. Rows may be the whole board's
// arrays; they are filtered to this item. extra carries the module row, the
// file targets from fileTargets, today ('YYYY-MM-DD'): a snooze is printed
// only while it runs on that day, without today never, the comments (the
// threads of the actions and the chat of the card) and pictures (from
// picturesByComment). pictures must be given whenever comments is, or a
// message with only a picture reads as one whose picture was lost.
export function renderItemMd(item, plans, actions, questions, rulings, participants, extra = {}) {
  const { module = null, files = [], today = null } = extra
  const pictures = extra.pictures ?? new Map()
  const lines = [`# ${oneLine(item.title)}`, '']
  const meta = [`Auðkenni: ${oneLine(item.id)}`, `Staða: ${STATUS_NAMES[item.status] ?? oneLine(item.status)}`]
  if (item.status === 'waiting' && item.waiting_on) meta.push(`Bíður eftir: ${person(item.waiting_on, participants)}`)
  if (isSnoozed(item.snoozed_until ?? null, today)) {
    const who = oneLine(item.waits_for)
    meta.push(who ? `Bíður utanaðkomandi: ${who}, gá aftur ${snoozeText(item.snoozed_until, item.snooze_reason)}` : `Frestað til: ${snoozeText(item.snoozed_until, item.snooze_reason)}`)
  }
  if (module) meta.push(`Módúll: ${oneLine(module.name)} (${oneLine(module.slug)})`)
  const tags = (item.tags ?? []).map(oneLine).filter(Boolean)
  if (tags.length) meta.push(`Merki: ${tags.join(', ')}`)
  const keywords = (item.keywords ?? []).map(oneLine).filter(Boolean)
  if (keywords.length) meta.push(`Leitarorð: ${keywords.join(', ')}`)
  if (item.created_at) meta.push(`Stofnað: ${iso(item.created_at)}, af ${person(item.created_by, participants)}`)
  if (item.updated_at) meta.push(`Uppfært: ${iso(item.updated_at)}`)
  if (item.closed_at) meta.push(`Lokað: ${iso(item.closed_at)}`)
  if (item.source_ref) meta.push(`Uppruni: ${oneLine(item.source_ref)}`)
  lines.push(...meta.map((m) => `- ${m}`), '')

  const section = (heading, text) => {
    const body = multiLine(text)
    if (body) lines.push(`## ${heading}`, '', body, '')
  }
  section('Hvar erum við', item.summary)
  section('Lýsing', item.body)
  section('Næsta skref', item.next_step)
  if (multiLine(item.next_prompt)) lines.push('## Prompt fyrir næsta skref', '', fenced(item.next_prompt), '')

  const itemPlans = plansOf(item, plans)
  if (itemPlans.length) {
    const states = usesOrder(itemPlans) ? planStates(itemPlans) : null
    const line = orderLine(itemPlans)
    lines.push('## Plön', '')
    if (line) lines.push(`${ORDER_LINE[line.kind]}: ${joinNames(line.names.map(oneLine), 'og')}.`, '')
    for (const plan of itemPlans.filter((p) => p.status !== 'done')) lines.push(...planBlock(plan, rulings, { state: states?.get(plan.id) ?? null }))
    const donePlans = itemPlans.filter((p) => p.status === 'done')
    if (donePlans.length) {
      lines.push(`Lokin plön, úrskurðir þeirra eru í ${HISTORY_FILE}:`, '')
      for (const plan of donePlans) {
        const path = plan.path ? `, ${oneLine(plan.path)}` : ''
        const count = rulings.filter((r) => r.plan_id === plan.id).length
        lines.push(`- ${oneLine(plan.name)}: ${PLAN_NAMES.done}${path}, úrskurðir: ${count}`)
      }
      lines.push('')
    }
  }

  const threads = threadsByAction(extra.comments ?? [])
  const serviceId = serviceIdOf(participants)
  const threadOf = (a) => threads.get(a.id) ?? []
  const openActions = actions.filter((a) => a.item_id === item.id && !a.done_at).sort(byCreated)
  const closedActions = closedActionsOf(item, actions)
  if (openActions.length || closedActions.length) {
    lines.push('## Handtök', '')
    for (const a of openActions) lines.push(...actionBlock(a, participants, true, today, threadOf(a), serviceId, pictures))
    if (closedActions.length) {
      lines.push(`Lokin handtök, fullur texti er í ${HISTORY_FILE}:`, '')
      for (const a of closedActions) lines.push(closedLine(a, participants, threadOf(a), serviceId))
      lines.push('')
    }
  }

  const itemQuestions = questions.filter((q) => q.item_id === item.id).sort(byCreated)
  if (itemQuestions.length) {
    lines.push('## Spurningar', '')
    for (const q of itemQuestions) {
      const answered = q.answer !== null && q.answer !== undefined
      lines.push(`### Spurning #${shortId(q.id)}, ${answered ? 'svarað' : 'ósvöruð'}`, '')
      lines.push(`- Frá: ${person(q.asked_by, participants)}`)
      if (q.asked_to) lines.push(`- Til: ${person(q.asked_to, participants)}`)
      if (q.created_at) lines.push(`- Spurt: ${iso(q.created_at)}`)
      lines.push('')
      if (multiLine(q.body)) lines.push(multiLine(q.body), '')
      if (answered) {
        const when = q.answered_at ? `, ${iso(q.answered_at)}` : ''
        lines.push(`Svar frá ${person(q.answered_by, participants)}${when}:`, '')
        if (multiLine(q.answer)) lines.push(multiLine(q.answer), '')
      }
    }
  }

  const chat = (extra.comments ?? []).filter((c) => c.item_id === item.id && !c.action_id).sort(byCreated)
  if (chat.length) {
    lines.push('## Spjall', '')
    for (const c of chat) {
      const pics = pictures.get(c.id) ?? []
      const [first = '', ...rest] = multiLine(c.body).split('\n')
      lines.push(`- ${iso(c.created_at)} ${person(c.user_id, participants)}:${messageText(first, pics)}`)
      for (const line of rest) lines.push(line ? `  ${line}` : '')
      lines.push(...pictureLines(pics, '  '))
    }
    lines.push('')
  }

  if (files.length) lines.push('## Skrár', '', ...files.map(fileLine), '')

  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

// saga.md: what is closed on the item, done plans with their rulings and
// closed actions with their text. A payload is never written here, only its
// length. Returns null when nothing on the item is closed. extra carries the
// comments (the threads of the actions) and pictures (from picturesByComment).
// pictures must be given whenever comments is, or a message with only a
// picture reads as one whose picture was lost.
export function renderSagaMd(item, plans, actions, rulings, participants, extra = {}) {
  const donePlans = plansOf(item, plans).filter((p) => p.status === 'done')
  const closedActions = closedActionsOf(item, actions)
  const pictures = extra.pictures ?? new Map()
  if (!donePlans.length && !closedActions.length) return null
  const lines = [
    `# Saga: ${oneLine(item.title)}`,
    '',
    `- Auðkenni: ${oneLine(item.id)}`,
    '',
    `Það sem er lokið á verkinu: lokin plön með úrskurðum og lokin handtök. Það sem er opið er í ${ITEM_FILE}, og hún ræður ef skrárnar greinir á. Lestu þessa skrá aðeins þegar þú þarft úrskurð eða handtak sem er lokið.`,
    '',
  ]
  if (donePlans.length) {
    lines.push('## Lokin plön', '')
    for (const plan of donePlans) lines.push(...planBlock(plan, rulings))
  }
  if (closedActions.length) {
    const threads = threadsByAction(extra.comments ?? [])
    const serviceId = serviceIdOf(participants)
    lines.push('## Lokin handtök', '')
    for (const a of closedActions) lines.push(...actionBlock(a, participants, false, null, threads.get(a.id) ?? [], serviceId, pictures))
  }
  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

// ---------- pointer ----------

export function pointerJson(file, hash) {
  const pointer = {
    name: file.name,
    size: file.size,
    mime: file.mime ?? null,
    storage_path: file.storage_path,
    sha256: hash,
  }
  return `${JSON.stringify(pointer, null, 2)}\n`
}

// ---------- the plan ----------

// The local folder of an item. A folder already on disk that ends with the
// item's id suffix is reused, so a title change does not start a new folder.
// The folder named by the current slug wins, otherwise the lexically first
// match. A folder claimed by an earlier item is not reused. When the slug is
// taken by an earlier item (same title, same first 6 id characters) the whole
// id is the suffix.
function folderFor(item, folders, claimed) {
  const slug = itemSlug(item)
  const short = idPart(item.id)
  const base = slug.slice(0, slug.length - short.length)
  let want = slug
  for (const tag of [short, idPart(item.id, Infinity)]) {
    want = base + tag
    if (claimed.has(want)) continue
    const local = folders.filter((f) => (f === tag || f.endsWith(`-${tag}`)) && !claimed.has(f)).sort()
    if (local.includes(want)) return want
    return local[0] ?? want
  }
  return want
}

function itemTargets(item, data, slug, withFiles, today, pictures) {
  const files = fileTargets(item, data.files ?? [], data.project?.id)
  const module = (data.modules ?? []).find((m) => m.id === item.module_id) ?? null
  const content = renderItemMd(item, data.plans ?? [], data.actions ?? [], data.questions ?? [], data.rulings ?? [], data.participants ?? [], {
    module,
    files,
    comments: data.comments ?? [],
    pictures,
    today,
  })
  const targets = [{ path: `${slug}/${ITEM_FILE}`, kind: 'md', source: ITEM_FILE, content, files }]
  const saga = renderSagaMd(item, data.plans ?? [], data.actions ?? [], data.rulings ?? [], data.participants ?? [], { comments: data.comments ?? [], pictures })
  if (saga) targets.push({ path: `${slug}/${HISTORY_FILE}`, kind: 'md', source: HISTORY_FILE, content: saga })
  if (!withFiles) return targets
  for (const f of files) {
    if (f.kind === 'repo') continue
    const t = { path: `${slug}/${f.name}`, kind: f.kind, source: f.file }
    if (f.kind === 'invalid') t.reason = BAD_STORAGE_PATH
    targets.push(t)
  }
  return targets
}

// Every path sync may write, relative to the out folder with / separators:
// { path, kind: 'md', source: 'item.md' | 'saga.md' | 'STATUS.md', content, files? }
// { path, kind: 'copy' | 'pointer', source: FileRow }
// { path, kind: 'invalid', source: FileRow, reason }.
// folders: names of the folders directly under the out folder.
// Mirrored items come first in order of creation. Then items that left the
// mirror set (dropped, or done too long ago) but still have a local folder
// and are in data: their item.md and saga.md are rendered one last time, with
// no file downloads. STATUS.md last.
export function mirrorTargets(data, now, folders = []) {
  const targets = []
  const claimed = new Set()
  const mirrored = itemsToMirror(data, now).sort(byCreated)
  const ids = new Set(mirrored.map((i) => i.id))
  const today = dayOf(now)
  const pictures = picturesByComment(data.files ?? [])
  for (const item of mirrored) {
    const slug = folderFor(item, folders, claimed)
    claimed.add(slug)
    targets.push(...itemTargets(item, data, slug, true, today, pictures))
  }
  for (const item of (data.items ?? []).filter((i) => !ids.has(i.id)).sort(byCreated)) {
    const slug = folderFor(item, folders, claimed)
    if (!folders.includes(slug)) continue
    claimed.add(slug)
    targets.push(...itemTargets(item, data, slug, false, today, pictures))
  }
  const status = statusMarkdown(data, data.participants ?? [], { today, all: true })
  targets.push({ path: STATUS_FILE, kind: 'md', source: STATUS_FILE, content: status })
  return targets
}

// existing: Map<path, { size, sha256?, pointerStoragePath? }> for files on disk.
// opts: { now, folders }. Returns [{ path, action, source, content?, reason? }]
// with action 'write', 'skip', 'pointer' or 'fail'. A copy is also skipped
// when an earlier sync left a pointer next to it for the same object (the
// bytes turned out to be 10 MB or more, see executeMirror).
export function planMirror(data, existing, { now, folders = [] }) {
  return mirrorTargets(data, now, folders).map((t) => {
    const have = existing.get(t.path)
    if (t.kind === 'md') {
      const same = have?.sha256 === sha256(t.content)
      return same ? { path: t.path, action: 'skip', source: t.source } : { path: t.path, action: 'write', source: t.source, content: t.content }
    }
    if (t.kind === 'invalid') return { path: t.path, action: 'fail', source: t.source, reason: t.reason }
    if (t.kind === 'pointer') {
      return { path: t.path, action: have?.pointerStoragePath === t.source.storage_path ? 'skip' : 'pointer', source: t.source }
    }
    const fallback = existing.get(`${t.path}${POINTER_SUFFIX}`)
    const same = (have && have.size === t.source.size) || fallback?.pointerStoragePath === t.source.storage_path
    return { path: t.path, action: same ? 'skip' : 'write', source: t.source }
  })
}
