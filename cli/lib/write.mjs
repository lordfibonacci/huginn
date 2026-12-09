import { ACTION_TITLE_MAX } from './actions.mjs'
import { documentFiles } from './files.mjs'
import { PLAN_NAMES, isOnBoard } from './status.mjs'
import { WAITS_FOR_MAX } from './snooze.mjs'
import { joinNames } from './planOrder.mjs'

// Pure helpers behind the write commands: flag parsing, id prefixes, who and
// which module a short or slug means, the close guard, upload rules copied
// from the web and card placement without a DOM. No Supabase here; the
// database calls live in ops.mjs.

// ---------- flags ----------

const GLOBAL_SPEC = { project: 'value', json: 'bool', debug: 'bool', help: 'bool' }

// spec maps a flag name to 'value', 'multi' (repeatable value) or 'bool'.
// Unknown flags are refused (ruling R17). A value flag never takes a word that
// starts with --, so a missing value cannot swallow the next flag; use
// --name=value for a value that starts with --.
export function parseCommand(argv, spec, label) {
  const known = { ...GLOBAL_SPEC, ...spec }
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--') || arg === '--') {
      positional.push(arg)
      continue
    }
    const body = arg.slice(2)
    const eq = body.indexOf('=')
    const name = eq >= 0 ? body.slice(0, eq) : body
    const kind = Object.hasOwn(known, name) ? known[name] : undefined
    if (!kind) throw new Error(`Óþekktur rofi --${name} fyrir huginn ${label}. Sjá huginn --help.`)
    let value
    if (kind === 'bool') {
      if (eq >= 0) throw new Error(`--${name} tekur ekki gildi.`)
      value = true
    } else if (eq >= 0) {
      value = body.slice(eq + 1)
    } else {
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) throw new Error(`--${name} vantar gildi.`)
      value = next
      i++
    }
    if (kind === 'multi') {
      ;(flags[name] ??= []).push(value)
    } else {
      if (Object.hasOwn(flags, name)) throw new Error(`--${name} er gefinn oftar en einu sinni.`)
      flags[name] = value
    }
  }
  return { positional, flags }
}

// ---------- values ----------

export const ITEM_STATUSES = ['new', 'waiting', 'ready', 'building', 'parked', 'done', 'dropped']
export const CREATE_STATUSES = ['new', 'waiting', 'ready', 'building', 'parked']
export const PLAN_STATUSES = ['todo', 'building', 'done']

function isNone(value) {
  return String(value).trim().toLowerCase() === 'none'
}

// User id of the participant with this short, case insensitive (shorts are
// unique per project that way, migration 0006). 'none' gives null.
export function resolveShort(participants, short) {
  if (isNone(short)) return null
  const want = String(short).trim().toLocaleLowerCase('is')
  const hit = participants.find((p) => String(p.short).toLocaleLowerCase('is') === want)
  if (!hit) {
    const known = participants.map((p) => p.short).join(', ')
    throw new Error(`Enginn þátttakandi með skammstöfunina ${short}. Í boði: ${known}.`)
  }
  return hit.user_id
}

// Module id for a slug. 'none' gives null.
export function resolveModule(modules, slug) {
  if (isNone(slug)) return null
  const want = String(slug).trim()
  const hit = modules.find((m) => m.slug === want)
  if (!hit) throw new Error(`Enginn módúll með slug ${slug}. Slug módúla sjást í huginn pull --json.`)
  return hit.id
}

export function parseTags(text) {
  const tags = String(text ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  return [...new Set(tags)]
}

// The status and waiting_on part of an item patch. waitingOn is undefined when
// --waiting-on was not given, null for none, else a user id. Like the web
// (statusPatch in panel.ts), any status other than waiting clears waiting_on.
// Unlike the web, waiting with nobody to wait on is allowed. A person given
// without a status means the item now waits on them.
export function statusPatch(status, waitingOn) {
  if (status !== undefined && !ITEM_STATUSES.includes(status)) {
    throw new Error(`Óþekkt staða: ${status}. Í boði: ${ITEM_STATUSES.join(', ')}.`)
  }
  if (status === undefined) {
    if (waitingOn === undefined) return {}
    return waitingOn === null ? { waiting_on: null } : { status: 'waiting', waiting_on: waitingOn }
  }
  if (status === 'waiting') return waitingOn === undefined ? { status } : { status, waiting_on: waitingOn }
  if (waitingOn) throw new Error('--waiting-on á aðeins við þegar verkið bíður (--status waiting).')
  return { status, waiting_on: null }
}

function countWord(n, one, many) {
  return `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : many}`
}

// Review focus 3: an item with an unanswered question or an open action is not
// closed (done or dropped) unless forced.
export function guardClose(item, questions, actions, force) {
  if (force) return { ok: true }
  const openQ = questions.filter((q) => q.item_id === item.id && q.answer == null).length
  const openA = actions.filter((a) => a.item_id === item.id && a.done_at == null).length
  if (openQ === 0 && openA === 0) return { ok: true }
  const parts = []
  if (openQ) parts.push(countWord(openQ, 'ósvaraða spurningu', 'ósvaraðar spurningar'))
  if (openA) parts.push(countWord(openA, 'opið handtak', 'opin handtök'))
  return {
    ok: false,
    reason: `Verkið á ${parts.join(' og ')} eftir. Svaraðu og kláraðu fyrst, eða notaðu --force til að loka samt.`,
  }
}

// ---------- ids (ruling R15) ----------

const KIND_NONE = {
  item: 'neitt verk',
  question: 'neina spurningu',
  action: 'neitt handtak',
  plan: 'neitt plan',
  file: 'neina skrá',
  comment: 'nein skilaboð í þræðinum',
}

function uuidOf(hex) {
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// A full uuid or a prefix of at least 8 hex characters (a leading # and dashes
// allowed), as the range of uuids it covers. uuid order in Postgres is byte
// order, the same as the order of the hex text, so lo..hi finds the prefix.
export function idRange(input) {
  const raw = String(input ?? '').trim().toLowerCase().replace(/^#/, '')
  const hex = raw.replace(/-/g, '')
  if (!/^[0-9a-f-]+$/.test(raw) || !/^[0-9a-f]{8,32}$/.test(hex)) {
    throw new Error(`Auðkennið ${input} er ógilt. Gefðu heilt uuid eða að minnsta kosti 8 fyrstu stafi þess.`)
  }
  return { prefix: hex, lo: uuidOf(hex.padEnd(32, '0')), hi: uuidOf(hex.padEnd(32, 'f')) }
}

export function pickOne(rows, input, kind) {
  const { prefix } = idRange(input)
  const hits = rows.filter((r) => String(r.id).replace(/-/g, '').toLowerCase().startsWith(prefix))
  if (hits.length === 0) throw new Error(`Auðkennið ${input} passar ekki við ${KIND_NONE[kind] ?? 'neitt'} í verkefninu.`)
  if (hits.length > 1) throw new Error(`Auðkennið ${input} passar við fleiri en eitt atriði, gefðu lengra auðkenni.`)
  return hits[0]
}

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

// ---------- uploads: copies of src/vinnubord/lib/upload.ts (ruling R3) ----------

export const MAX_UPLOAD_BYTES = 52428800
export const MAX_NAME_LENGTH = 180

export function validateUpload(file) {
  if (file.size <= 0) return { ok: false, reason: 'Skráin er tóm.' }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'Skráin er stærri en 50 MB. Stærri skrár bíða Pro-áskriftar.' }
  }
  if (file.name.length > MAX_NAME_LENGTH) {
    return { ok: false, reason: 'Nafn skrárinnar er of langt. Hámark er 180 stafir.' }
  }
  return { ok: true }
}

export const NOTE_MAX = 200
export const NOTE_TOO_LONG = 'Lýsing má mest vera 200 stafir.'

export function normalizeNote(input) {
  const note = (input ?? '').replace(/\s+/g, ' ').trim()
  if (note === '') return { ok: true, note: null }
  if (note.length > NOTE_MAX) return { ok: false, reason: NOTE_TOO_LONG }
  return { ok: true, note }
}

export const TAG_MAX = 40

// Same rule as normalizeTag in src/vinnubord/lib/tags.ts.
export function normalizeTag(input) {
  const name = (input ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('is')
  if (name === '') return { ok: false, reason: 'Taggið þarf nafn.' }
  if (name.length > TAG_MAX) return { ok: false, reason: 'Tagg má mest vera 40 stafir.' }
  if (name.includes(',')) return { ok: false, reason: 'Tagg má ekki hafa kommu.' }
  return { ok: true, name }
}

export function parseKeywords(text) {
  return [...new Set(parseTags(text).map((k) => k.toLocaleLowerCase('is')))]
}

// The prompt of a plan as read from a file. A leading byte order mark is
// dropped (the session title hook wants "Lotuheiti:" at the start of a line)
// and a blank text is no prompt.
export function promptOf(text) {
  const body = String(text ?? '').replace(/^\uFEFF/, '')
  return body.trim() === '' ? null : body
}

// --needs "7aa5b1f1,877733e1" or "none", against the plans of the card: full
// ids, each once, in the order given. An id is matched among these plans only,
// so a plan of another card is never accepted.
export function parseNeeds(text, plans) {
  const tokens = String(text ?? '').split(',').map((t) => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean)
  if (tokens.length === 0) throw new Error('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
  if (tokens.length === 1 && tokens[0] === 'none') return []
  const out = []
  for (const token of tokens) {
    if (!/^[0-9a-f-]{8,36}$/.test(token)) throw new Error(`--needs: "${token}" er ekki auðkenni plans (minnst 8 stafir).`)
    const hits = plans.filter((p) => p.id.toLowerCase().startsWith(token))
    if (hits.length === 0) throw new Error(`--needs: ekkert plan á þessu spjaldi byrjar á ${token}.`)
    if (hits.length > 1) throw new Error(`--needs: ${token} á við fleiri en eitt plan á spjaldinu.`)
    if (!out.includes(hits[0].id)) out.push(hits[0].id)
  }
  return out
}

// ---------- actions: title, kind, answer and snooze (migration 0018) ----------

export const ACTION_KINDS = ['check', 'yesno', 'text']
export const REASON_MAX = 80

// A snooze day: 'YYYY-MM-DD', a real day and later than today (both UTC days).
export function parseDay(text, today) {
  const shaped = typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text)
  // Month 00 or 13 and day 32 give an Invalid Date, which toISOString refuses.
  const d = shaped ? new Date(`${text}T00:00:00Z`) : null
  const ok =
    shaped &&
    !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === text &&
    text > today
  if (!ok) throw new Error(`Dagurinn þarf að vera seinna en í dag (${today}), á forminu ÁÁÁÁ-MM-DD.`)
  return text
}

export function normalizeTitle(text) {
  const title = String(text ?? '').trim()
  if (title === '') throw new Error('Fyrirsögn má ekki vera tóm.')
  if (title.length > ACTION_TITLE_MAX) throw new Error(`Fyrirsögn má mest vera ${ACTION_TITLE_MAX} stafir.`)
  return title
}

export function normalizeReason(text) {
  const reason = String(text ?? '').trim()
  if (reason === '') return null
  if (reason.length > REASON_MAX) throw new Error(`Ástæða frestunar má mest vera ${REASON_MAX} stafir.`)
  return reason
}

// --hold "ástæða" or "none": the reason a plan must not start yet, one line,
// at most REASON_MAX characters. null lifts the hold.
export function parseHold(text) {
  const reason = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (reason === '') throw new Error('--hold vantar ástæðu, eða none.')
  if (reason.toLowerCase() === 'none') return null
  if (reason.length > REASON_MAX) throw new Error(`Ástæða stöðvunar má mest vera ${REASON_MAX} stafir.`)
  return reason
}

// plan set --status building: a plan that waits for another plan or is
// stopped is not started, so a session that began too early or with the wrong
// prompt stops at its first command. state is the plan's PlanState.
export function guardStart(state, force) {
  if (force || !state) return { ok: true }
  if (state.kind === 'waiting') return { ok: false, reason: `Planið bíður eftir ${joinNames(state.on, 'og')}. Lotan byrjar of snemma eða á röngu plani: stöðvaðu og segðu Heimi frá. --force aðeins ef hann segir til.` }
  if (state.kind === 'held') {
    return { ok: false, reason: `Planið er stöðvað: ${state.reason}. Lotan á ekki að byrja það: stöðvaðu og segðu Heimi frá. Fable lota tekur stöðvunina af.` }
  }
  return { ok: true }
}

// A hold is only for a plan that is not started. hold is parseHold's answer
// (null lifts the hold), status the plan's status as the command leaves it.
// Returns the refusal, or null when the hold may be written.
export function holdRefused(hold, status) {
  if (hold === null || hold === undefined || status === 'todo') return null
  return `Aðeins plan sem er ekki byrjað má stöðva. Planið er ${PLAN_NAMES[status]}.`
}

// The name of whoever a card waits on outside Huginn (--waits-for): inner
// whitespace collapsed, never empty, at most WAITS_FOR_MAX characters.
export function normalizeWaitsFor(text) {
  const name = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (name === '') throw new Error('--waits-for vantar nafn.')
  if (name.length > WAITS_FOR_MAX) throw new Error(`Nafn þess sem beðið er eftir má mest vera ${WAITS_FOR_MAX} stafir.`)
  return name
}

// The action columns behind --title, --kind, --advice, --snooze and
// --snooze-reason. A flag not given leaves its column out; an empty --advice
// clears it. --snooze without a reason writes a null reason.
export function actionFields(flags, today) {
  const fields = {}
  if (flags.title !== undefined) fields.title = normalizeTitle(flags.title)
  if (flags.kind !== undefined) {
    if (!ACTION_KINDS.includes(flags.kind)) {
      throw new Error(`Óþekkt gerð: ${flags.kind}. Í boði: ${ACTION_KINDS.join(', ')}.`)
    }
    fields.kind = flags.kind
  }
  if (flags.advice !== undefined) {
    const advice = String(flags.advice).trim()
    fields.advice = advice === '' ? null : advice
  }
  if (flags.snooze !== undefined) {
    fields.snoozed_until = parseDay(flags.snooze, today)
    fields.snooze_reason = normalizeReason(flags['snooze-reason'])
  } else if (flags['snooze-reason'] !== undefined) {
    throw new Error('--snooze-reason á aðeins við með --snooze.')
  }
  return fields
}

const NEEDS_ANSWER = 'Þetta handtak er já eða nei spurning: gefðu --answer yes eða --answer no.'
const NEEDS_TEXT = 'Þetta handtak biður um svar: gefðu --text "..".'

// The answer columns of action done, by the action's kind. The database
// refuses a yesno closed without an answer; this says so first, in Icelandic.
export function doneFields(action, flags) {
  if (action.kind !== 'yesno' && flags.answer !== undefined) {
    throw new Error('--answer á aðeins við já eða nei handtak.')
  }
  const text = flags.text !== undefined ? String(flags.text).trim() : ''
  if (action.kind === 'yesno') {
    if (flags.answer !== 'yes' && flags.answer !== 'no') throw new Error(NEEDS_ANSWER)
    return text ? { answer: flags.answer, answer_text: text } : { answer: flags.answer }
  }
  if (action.kind === 'text') {
    if (!text) throw new Error(NEEDS_TEXT)
    return { answer_text: text }
  }
  if (flags.text !== undefined) throw new Error('--text á ekki við handtak sem er bara hakað.')
  return {}
}

export function storageSafeName(name) {
  const safe = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
  return safe.length > 0 ? safe : 'skra'
}

// Same key as uploadFile in src/vinnubord/lib/api.ts.
export function storagePath(projectId, itemId, uuid, name) {
  return `${projectId}/${itemId}/${uuid}_${storageSafeName(name)}`
}

// The key of "same path is the same file" (0014): variants of one repo path
// (backslashes, a leading ./, doubled slashes, spaces around it) are one key.
export function normalizeRepoPath(input) {
  let path = String(input).trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/')
  while (path.startsWith('./')) path = path.slice(2)
  if (path === '') throw new Error('Slóðin er tóm.')
  return path
}

// The browser fills File.type for the web; the CLI guesses from the extension.
const MIME = {
  md: 'text/markdown',
  txt: 'text/plain',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  csv: 'text/csv',
  js: 'text/javascript',
  json: 'application/json',
  sql: 'application/sql',
  yaml: 'application/yaml',
  yml: 'application/yaml',
  pdf: 'application/pdf',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
}

export function mimeFor(name) {
  const dot = name.lastIndexOf('.')
  if (dot < 0) return null
  return MIME[name.slice(dot + 1).toLowerCase()] ?? null
}

// ---------- placement (ruling R14) ----------

// Copy of src/vinnubord/lib/placement.ts, checked by parity.test.mjs.
export const NEW_CARD_GAP = 40
const MAX_STEPS = 12

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function placeNewCard(opts) {
  const { anchor, center, size, obstacles } = opts
  const stepY = size.h + NEW_CARD_GAP
  const candidates = []
  if (anchor) {
    const left = anchor.x - NEW_CARD_GAP - size.w
    const right = anchor.x + anchor.w + NEW_CARD_GAP
    for (let k = 0; k < MAX_STEPS; k++) {
      const y = anchor.y + k * stepY
      candidates.push({ x: left, y }, { x: right, y })
    }
  } else {
    const x = center.x - size.w / 2
    const y = center.y - size.h / 2
    const stepX = size.w + NEW_CARD_GAP
    for (let k = 0; k < MAX_STEPS; k++) {
      const dy = k * stepY
      candidates.push({ x, y: y + dy }, { x: x + stepX, y: y + dy }, { x: x - stepX, y: y + dy })
    }
  }
  const round = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) })
  const free = candidates.find((p) => !obstacles.some((o) => overlaps({ ...p, ...size }, o)))
  return round(free ?? candidates[0])
}

// Sizes from the --hg-* tokens in src/vinnubord/vinnubord.css and NEW_CARD_SIZE
// in Board.tsx, checked by parity.test.mjs. CSS_TOKENS names the token behind
// each plain px value.
export const CSS_TOKENS = {
  packW: 'pack-w',
  packPadTop: 'pack-pad-top',
  packTitleGap: 'pack-title-gap',
  packTitleSize: 'pack-title-size',
  moduleIndent: 'module-indent',
  moduleGap: 'module-gap',
  moduleNameSize: 'module-name-size',
  moduleCountSize: 'module-count-size',
  moduleRowGap: 'module-row-gap',
  moduleLineSize: 'module-line-size',
  moduleLineGap: 'module-line-gap',
  touch: 'touch',
  cardW: 'card-w',
  cardStSize: 'card-st-size',
  cardBySize: 'card-by-size',
  cardModuleGap: 'card-module-gap',
  cardStGap: 'card-st-gap',
  cardTitleSize: 'card-title-size',
  avSize: 'av-size',
  cardChipsGap: 'card-chips-gap',
  cardChipGap: 'card-chip-gap',
  chipSize: 'chip-size',
  cardPlansGap: 'card-plans-gap',
  barH: 'bar-h',
  cardPlanLabelGap: 'card-plan-label-gap',
  cardPlanLabelSize: 'card-plan-label-size',
}

// line-height normal for Manrope, and the 1.3 the card rows set.
const LH_NORMAL = 1.37
const LH_CARD = 1.3
// Average glyph width as a share of the font size, on the wide side so an
// estimate errs toward a taller box.
const GLYPH_BOLD = 0.62
const GLYPH_REGULAR = 0.56
// Room the open count ("3 opin") takes beside a module name.
const MODULE_COUNT_CHARS = 7
const BORDER = 2
// A card shows its mover row only when the item changed within this many days.
export const CARD_STAMP_DAYS = 7

const base = {
  packW: 440,
  packPadTop: 14,
  packTitleGap: 16,
  packTitleSize: 30,
  moduleIndent: 8,
  moduleGap: 12,
  modulePadY: 48,
  modulePadX: 56,
  moduleNameSize: 26,
  moduleCountSize: 15,
  moduleRowGap: 10,
  moduleLineSize: 15,
  moduleLineGap: 3,
  touch: 44,
  cardW: 250,
  cardPadY: 29,
  cardPadX: 34,
  cardStSize: 12,
  cardBySize: 12,
  cardModuleGap: 4,
  cardStGap: 8,
  cardTitleSize: 17,
  avSize: 20,
  cardChipsGap: 10,
  cardChipGap: 5,
  chipPadY: 6,
  chipPadX: 16,
  chipSize: 11,
  cardPlansGap: 11,
  barH: 5,
  cardPlanLabelGap: 6,
  cardPlanLabelSize: 11.5,
  newCardH: 120,
  gap: NEW_CARD_GAP,
}

export const BOARD_SIZES = {
  ...base,
  // Pack padding, title line and title gap: where the first module starts.
  // The title is a button at least --hg-touch tall, which beats its text line.
  packHead: Math.round(base.packPadTop + Math.max(base.touch, base.packTitleSize * LH_NORMAL) + base.packTitleGap),
}

const S = BOARD_SIZES

function lines(text, width, fontSize, glyph) {
  const len = String(text ?? '').length
  return Math.max(1, Math.ceil((len * fontSize * glyph) / width))
}

export function estimateModuleHeight(module) {
  const inner = S.packW - S.moduleIndent - S.modulePadX - BORDER
  const nameWidth = inner - S.moduleRowGap - MODULE_COUNT_CHARS * S.moduleCountSize * GLYPH_REGULAR
  let h = BORDER + S.modulePadY + lines(module.name, nameWidth, S.moduleNameSize, GLYPH_BOLD) * S.moduleNameSize * LH_NORMAL
  if (module.status_line) {
    h += S.moduleLineGap + lines(module.status_line, inner, S.moduleLineSize, GLYPH_REGULAR) * S.moduleLineSize * LH_NORMAL
  }
  return Math.ceil(Math.max(S.touch, h))
}

// Estimated height of an item card: status row, title, module line, mover row
// (recent changes only), chips and plan bars as ItemCard draws them. Never
// less than the size the web assumes for a card it has not drawn yet. A new card (no id) may carry fileCount.
export function estimateCardHeight(item, board = {}, now = Date.now()) {
  const inner = S.cardW - S.cardPadX - BORDER
  const mine = (rows) => (item.id ? (rows ?? []).filter((r) => r.item_id === item.id) : [])
  const fileCount = item.fileCount ?? documentFiles(mine(board.files)).length
  const actionsOpen = mine(board.actions).filter((a) => a.done_at == null).length
  const plans = mine(board.plans).length

  let h = BORDER + S.cardPadY
  h += S.cardStSize * LH_CARD + S.cardStGap
  h += lines(item.title, inner, S.cardTitleSize, GLYPH_BOLD) * S.cardTitleSize * LH_CARD
  if (item.module_id) h += S.cardModuleGap + S.cardBySize * LH_CARD
  const changed = Date.parse(item.updated_at ?? '')
  if (Number.isFinite(changed) && now - changed <= CARD_STAMP_DAYS * 86_400_000) h += S.cardStGap + S.avSize

  const chips = []
  if (fileCount > 0) chips.push(`${fileCount} skrár`)
  if (actionsOpen > 0) chips.push(`${actionsOpen} handtök`)
  if (chips.length) {
    const width = chips.reduce((sum, c) => sum + c.length * S.chipSize * GLYPH_REGULAR + S.chipPadX + S.cardChipGap, 0)
    const rows = Math.max(1, Math.ceil(width / inner))
    const rowH = S.chipSize * LH_NORMAL + S.chipPadY
    h += S.cardChipsGap + rows * rowH + (rows - 1) * S.cardChipGap
  }
  if (plans > 0) h += S.cardPlansGap + S.barH + S.cardPlanLabelGap + S.cardPlanLabelSize * LH_NORMAL

  return Math.ceil(Math.max(S.newCardH, h))
}

// Pack columns and module cards as world rects, laid out like PackColumn:
// packages by position, each pack's modules by position under its title.
// Modules in no pack are not drawn, so they get no rect.
export function boardRects(board) {
  const packs = []
  const modules = new Map()
  const pkgs = [...(board.packages ?? [])].sort((a, b) => a.position - b.position)
  for (const pkg of pkgs) {
    const mods = (board.modules ?? [])
      .filter((m) => m.package_id === pkg.id)
      .sort((a, b) => a.position - b.position)
    let y = pkg.pos_y + S.packHead
    for (const m of mods) {
      const h = estimateModuleHeight(m)
      modules.set(m.id, { x: pkg.pos_x + S.moduleIndent, y, w: S.packW - S.moduleIndent, h })
      y += h + S.moduleGap
    }
    packs.push({ x: pkg.pos_x, y: pkg.pos_y, w: S.packW, h: y - pkg.pos_y })
  }
  return { packs, modules }
}

// Where a new card lands, the CLI's stand in for Board.placeNew. With a module
// in a pack: beside the module, as on the web. Without one: the web uses the
// centre of the view; the CLI has no view and starts at the top left corner of
// what is on the board (the origin on an empty board). Obstacles are pack
// columns, open cards and, for a card with no module to sit beside, boxes.
// When every spot placeNewCard tries is taken, the card goes straight below
// everything in that column, so it never overlaps.
export function placeItem(board, moduleId, card = { title: '', tags: [] }, now = Date.now()) {
  const { packs, modules } = boardRects(board)
  const cards = (board.items ?? [])
    // a closed card still on the board is an obstacle
    .filter((i) => isOnBoard(i, now))
    .map((i) => ({ x: i.pos_x, y: i.pos_y, w: S.cardW, h: estimateCardHeight(i, board) }))
  const anchor = (moduleId && modules.get(moduleId)) || null
  // A card with no module to sit beside keeps out of the boxes. One with a
  // module does not: a box may be drawn around its pack.
  const zones = anchor ? [] : (board.zones ?? []).map((z) => ({ x: z.pos_x, y: z.pos_y, w: z.w, h: z.h }))
  const obstacles = [...packs, ...cards, ...zones]
  // A new card is just changed and sits in its module, so it gets the stamp
  // row and the module line, as on the web.
  const fresh = { ...card, module_id: card.module_id ?? moduleId ?? null, updated_at: card.updated_at ?? new Date().toISOString() }
  const size = { w: S.cardW, h: estimateCardHeight(fresh, board) }

  let origin = { x: 0, y: 0 }
  if (obstacles.length) {
    origin = { x: Math.min(...obstacles.map((o) => o.x)), y: Math.min(...obstacles.map((o) => o.y)) }
  }
  const center = { x: origin.x + size.w / 2, y: origin.y + size.h / 2 }

  const pos = placeNewCard({ anchor, center, size, obstacles })
  if (!obstacles.some((o) => overlaps({ ...pos, ...size }, o))) return pos

  let y = pos.y
  for (const o of obstacles) {
    if (o.x < pos.x + size.w && o.x + o.w > pos.x) y = Math.max(y, o.y + o.h + NEW_CARD_GAP)
  }
  return { x: pos.x, y: Math.ceil(y) }
}

// ---------- boxes (kassar) ----------

// Room between a box's edge and the cards the CLI places in it. The top is
// larger: the box name sits on the top border.
export const ZONE_PAD = 24
export const ZONE_TOP = 40
// Rows are tried every ZONE_SCAN px, down to the first row below the lowest
// card, which is always free.
const ZONE_SCAN = 20

const foldZoneName = (s) => String(s).trim().toLocaleLowerCase('is')

// The one box with this name, in any case.
export function resolveZone(zones, name) {
  const want = foldZoneName(name)
  if (!want) throw new Error('--zone vantar gildi.')
  const hits = (zones ?? []).filter((z) => foldZoneName(z.title) === want)
  if (hits.length === 1) return hits[0]
  const shown = String(name).trim()
  if (hits.length > 1) throw new Error(`Fleiri en einn kassi heitir ${shown}. Endurnefndu annan þeirra.`)
  const known = (zones ?? []).map((z) => z.title).join(', ')
  throw new Error(`Kassinn ${shown} fannst ekki. ${known ? `Kassar: ${known}.` : 'Engir kassar eru á borðinu.'}`)
}

// The first free slot for a card in a box: columns left to right, rows top
// to bottom, NEW_CARD_GAP clear of every card. h is the height the box needs
// to hold the card, never less than it has.
export function placeInZone(zone, size, cards) {
  const stepX = S.cardW + NEW_CARD_GAP
  const cols = Math.max(1, Math.floor((zone.w - 2 * ZONE_PAD + NEW_CARD_GAP) / stepX))
  const grown = cards.map((c) => ({
    x: c.x - NEW_CARD_GAP,
    y: c.y - NEW_CARD_GAP,
    w: c.w + 2 * NEW_CARD_GAP,
    h: c.h + 2 * NEW_CARD_GAP,
  }))
  const x0 = zone.pos_x + ZONE_PAD
  const y0 = zone.pos_y + ZONE_TOP
  const bottom = Math.max(y0, ...grown.map((o) => o.y + o.h))
  const lastRow = Math.ceil((bottom - y0) / ZONE_SCAN)
  let pos = { x: x0, y: y0 }
  scan: for (let row = 0; row <= lastRow; row++) {
    for (let col = 0; col < cols; col++) {
      const p = { x: x0 + col * stepX, y: y0 + row * ZONE_SCAN }
      if (!grown.some((o) => overlaps({ ...p, ...size }, o))) {
        pos = p
        break scan
      }
    }
  }
  return { pos, h: Math.max(zone.h, pos.y + size.h + ZONE_PAD - zone.pos_y) }
}

function cardRect(item, board) {
  return { x: item.pos_x, y: item.pos_y, w: S.cardW, h: estimateCardHeight(item, board) }
}

// Where a card lands in a box. A card that has an id is being moved and is
// not its own obstacle; a new one gets the stamp row, as in placeItem.
export function placeItemInZone(board, zone, card, now = Date.now()) {
  const cards = (board.items ?? []).filter((i) => i.id !== card.id && isOnBoard(i, now)).map((i) => cardRect(i, board))
  const sized = card.id ? card : { ...card, updated_at: card.updated_at ?? new Date().toISOString() }
  return placeInZone(zone, { w: S.cardW, h: estimateCardHeight(sized, board) }, cards)
}

// The web's rule for what lies in a box: the centre of the card, border included.
export function itemInZone(board, zone, item) {
  const r = cardRect(item, board)
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  return zone.pos_x <= cx && cx <= zone.pos_x + zone.w && zone.pos_y <= cy && cy <= zone.pos_y + zone.h
}
