import { KIND_LABEL, actionParts, answerText } from './actions.mjs'
import { STATUS_NAMES, isOpen, toneOf } from './status.mjs'
import { boardToday, mineNow } from './mine.mjs'
import { isSnoozed } from './snooze.mjs'

// Readable output of the CLI. Everything here is deterministic: the same data and the same day give the same string byte for byte (ISO dates, stable sorts, the day is a parameter).

// Genitive names for the "Bíður <X>" headings, keyed by participant short.
export const GENITIVE = { C: 'Claude', H: 'Heimis', Á: 'Árna' }

// Dative names for the "Hjá <X> núna" heading of pull --for.
const DATIVE = { C: 'Claude', H: 'Heimi', Á: 'Árna' }

// C0 controls, DEL and C1 controls (ESC, BEL, the CSI byte 0x9b and friends).
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g

// Every database string printed outside --json goes through this: whitespace
// collapsed to single spaces, then control characters removed, so text cannot
// break lines, inject markdown headings or send terminal escapes.
export function oneLine(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .replace(CONTROL_CHARS, '')
    .replace(/ {2,}/g, ' ')
    .trim()
}

function iso(stamp) {
  if (!stamp) return '?'
  const ms = Date.parse(stamp)
  return Number.isNaN(ms) ? String(stamp) : new Date(ms).toISOString()
}

function stampValue(stamp) {
  const ms = Date.parse(stamp ?? '')
  return Number.isNaN(ms) ? 0 : ms
}

function byId(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

function shortOf(userId, participants) {
  const short = participants.find((p) => p.user_id === userId)?.short
  return short ? oneLine(short) : '?'
}

// The first 8 characters of an id. Write commands take this prefix (ruling R15).
export function shortId(id) {
  return oneLine(String(id ?? '').slice(0, 8))
}

// "Frestað til 2026-12-14 (Bíður RV)", the bracket only with a reason.
function snoozeText(until, reason, word) {
  const why = oneLine(reason)
  return `${word} til ${oneLine(until)}${why ? ` (${why})` : ''}`
}

// "[tone] titill, staða, hver, hvenær #id". Who is the participant a waiting item
// waits on, otherwise the creator. When is updated_at. With a snooze ({ until,
// reason }) the status reads "Frestað til ..." and the tone is stone.
export function itemLine(item, participants, snooze = null) {
  const who = item.status === 'waiting' && item.waiting_on
    ? `bíður ${shortOf(item.waiting_on, participants)}`
    : `frá ${shortOf(item.created_by, participants)}`
  const status = snooze
    ? snoozeText(snooze.until, snooze.reason, 'Frestað')
    : STATUS_NAMES[item.status] ?? oneLine(item.status)
  const tone = toneOf(item, participants, snooze ? new Map([[item.id, snooze]]) : null)
  return `[${tone}] ${oneLine(item.title)}, ${status}, ${who}, ${oneLine(iso(item.updated_at))} #${shortId(item.id)}`
}

// actionParts with the columns a row from an older database may lack.
export function partsOf(action) {
  return actionParts({ ...action, body: action.body ?? '', title: action.title ?? null, advice: action.advice ?? null })
}

// Title and body as one line. A legacy action without a title has its heading
// cut from the body, so the body alone then carries the whole text.
function fullText(parts) {
  const title = oneLine(parts.title)
  const body = oneLine(parts.body)
  if (!body || body === title) return title
  if (body.startsWith(title)) return body
  return `${title} ${body}`
}

function kindPart(action) {
  return action.kind && action.kind !== 'check' ? `, ${KIND_LABEL[action.kind] ?? oneLine(action.kind)}` : ''
}

// Default view: owner, kind and title. With all: the snooze, the whole text,
// the advice and the edit mark too.
function actionLine(action, participants, all, today) {
  const parts = partsOf(action)
  const head = `  - Handtak, ${shortOf(action.owner, participants)}${kindPart(action)}`
  const id = ` #${shortId(action.id)}`
  if (!all) return `${head}: ${oneLine(parts.title)}${id}`
  const snooze = isSnoozed(action.snoozed_until ?? null, today)
    ? `, ${snoozeText(action.snoozed_until, action.snooze_reason, 'frestað')}`
    : ''
  const advice = oneLine(parts.advice)
  const text = `${fullText(parts)}${advice ? ` Ráðlegging: ${advice}` : ''}`
  const edited = action.updated_at ? `, breytt ${iso(action.updated_at)} af ${shortOf(action.updated_by, participants)}` : ''
  return `${head}${snooze}: ${text}${edited}${id}`
}

function subLines(item, data, participants, all, today) {
  const byCreated = (a, b) => stampValue(a.created_at) - stampValue(b.created_at) || byId(a, b)
  const open = (data.actions ?? []).filter((a) => a.item_id === item.id && a.done_at === null).sort(byCreated)
  const shown = all ? open : open.filter((a) => !isSnoozed(a.snoozed_until ?? null, today))
  const actions = shown.map((a) => actionLine(a, participants, all, today))
  const hidden = open.length - shown.length
  if (hidden === 1) actions.push('  - (1 frestað handtak)')
  if (hidden > 1) actions.push(`  - (${hidden} frestuð handtök)`)
  const questions = (data.questions ?? [])
    .filter((q) => q.item_id === item.id && q.answered_at === null)
    .sort(byCreated)
    .map((q) =>
      q.asked_to
        ? `  - Spurning til ${shortOf(q.asked_to, participants)}: ${oneLine(q.body)} #${shortId(q.id)}`
        : `  - Spurning: ${oneLine(q.body)} #${shortId(q.id)}`,
    )
  return [...actions, ...questions]
}

// Closed by a person and not yet handled by a session: closed, not cancelled,
// handled_at null (migration 0018 sets it when the service user closes an
// action or it is cancelled).
export function isUnhandled(action) {
  return action.done_at !== null && action.done_at !== undefined && !action.cancelled && action.handled_at === null
}

// The unhandled answers, oldest done_at first.
export function unhandledAnswers(data) {
  return (data.actions ?? [])
    .filter(isUnhandled)
    .sort((a, b) => stampValue(a.done_at) - stampValue(b.done_at) || byId(a, b))
}

// "- H, 2026-12-07T10:00:00.000Z: Nei, af því. Má þetta standa? (Verk i02 #i02) #a9"
// One end mark of the answer is dropped, so "Nei takk." does not read "Nei takk..".
function answerLine(action, data, participants) {
  const item = (data.items ?? []).find((i) => i.id === action.item_id)
  const card = item ? `${oneLine(item.title)} #${shortId(item.id)}` : `? #${shortId(action.item_id)}`
  const title = oneLine(partsOf(action).title)
  const answer = answerText(action, oneLine).replace(/[.!?]$/, '')
  return `- ${shortOf(action.done_by, participants)}, ${oneLine(iso(action.done_at))}: ${answer}. ${title} (${card}) #${shortId(action.id)}`
}

// pull --for: the participant with this short, case insensitive and trimmed
// like resolveShort in write.mjs, or an error.
export function participantByShort(participants, short) {
  const want = String(short ?? '').trim().toLocaleLowerCase('is')
  const p = participants.find((x) => String(x.short).toLocaleLowerCase('is') === want)
  if (!p) throw new Error(`Enginn þátttakandi með skammstöfunina ${oneLine(short)}.`)
  return p
}

function boardOf(data) {
  return {
    items: data.items ?? [],
    actions: data.actions ?? [],
    questions: data.questions ?? [],
    comments: data.comments ?? [],
    participants: data.participants ?? [],
  }
}

// pull --for: the list "Hjá þér núna" of one participant, in full.
export function mineText(data, participants, userId, today) {
  const p = participants.find((x) => x.user_id === userId)
  const name = p ? DATIVE[p.short] ?? oneLine(p.display_name) : oneLine(userId)
  const lines = mineNow(boardOf(data), userId, today)
  const out = [`# Hjá ${name} núna (${lines.length})`, '']
  if (!lines.length) {
    out.push('Ekkert bíður.', '')
    return out.join('\n')
  }
  lines.forEach((l, index) => {
    const n = `${index + 1}.`
    const card = `   Spjald: ${oneLine(l.item.title)} #${shortId(l.item.id)}`
    if (l.kind === 'action') {
      const parts = partsOf(l.action)
      const label = KIND_LABEL[l.action.kind] ?? KIND_LABEL.check
      out.push(`${n} ${label}: ${oneLine(parts.title)} #${shortId(l.action.id)}`, card)
      const title = oneLine(parts.title)
      const body = oneLine(parts.body)
      if (body && body !== title) out.push(`   ${body}`)
      const advice = oneLine(parts.advice)
      if (advice) out.push(`   Ráðlegging: ${advice}`)
      if (l.action.payload) out.push(`   Kóði fylgir (${String(l.action.payload).length} stafir), sjá huginn pull --json.`)
    } else if (l.kind === 'question') {
      out.push(`${n} Spurning: ${oneLine(l.question.body)} #${shortId(l.question.id)}`, card)
    } else {
      out.push(`${n} Spjald bíður: ${oneLine(l.item.title)} #${shortId(l.item.id)}`)
      out.push('   Ekkert handtak eða spurning á þér á þessu spjaldi.')
    }
    out.push('')
  })
  return out.join('\n')
}

function waitingHeading(userId, participants) {
  const p = participants.find((x) => x.user_id === userId)
  if (!p) return `Bíður: ${oneLine(userId)}`
  return GENITIVE[p.short] ? `Bíður ${GENITIVE[p.short]}` : `Bíður: ${oneLine(p.display_name)}`
}

// Text for huginn whoami. Every value comes from the database or auth.
export function whoamiText(user, project, me) {
  const kind = me.is_service ? ', þjónustunotandi' : ''
  return [
    oneLine(user.email),
    `Verkefni: ${oneLine(project.name)} (${oneLine(project.slug)})`,
    `Þátttakandi: ${oneLine(me.display_name)} (${oneLine(me.short)})${kind}`,
  ].join('\n')
}

// Service user first, then by short in Icelandic order, unknown users last.
function waitingOrder(userIds, participants) {
  const rank = (id) => {
    const p = participants.find((x) => x.user_id === id)
    return p ? (p.is_service ? 0 : 1) : 2
  }
  const short = (id) => participants.find((x) => x.user_id === id)?.short ?? ''
  return [...userIds].sort(
    (a, b) => rank(a) - rank(b) || short(a).localeCompare(short(b), 'is') || (a < b ? -1 : a > b ? 1 : 0),
  )
}

// pull --brief (ruling R26): for each participant the number of lines in
// mineNow on the given day (active actions, open questions and waiting cards
// with nothing of theirs on them), in the order statusMarkdown lists the
// "Bíður <X>" groups. Every participant is listed, zero included. The service
// user's entry also carries answers, the number of unhandled answers.
export function briefCounts(data, participants, today) {
  const board = boardOf(data)
  const answers = unhandledAnswers(data).length
  const ids = waitingOrder(participants.map((p) => p.user_id), participants)
  return ids.map((userId) => {
    const p = participants.find((x) => x.user_id === userId)
    const entry = {
      short: p.short,
      display_name: p.display_name,
      count: mineNow(board, userId, today).length,
    }
    if (p.is_service) entry.answers = answers
    return entry
  })
}

// The one line the session start hook prints, e.g.
// "Huginn: 2 bíða Claude (óunnin svör: 1), 1 bíða Árna, 0 bíða Heimis".
// The bracket only when there are unhandled answers.
export function briefLine(counts) {
  if (!counts.length) return 'Huginn: enginn þátttakandi.'
  const parts = counts.map(({ short, display_name, count, answers }) => {
    const part = GENITIVE[short] ? `${count} bíða ${GENITIVE[short]}` : `${count} bíða: ${oneLine(display_name)}`
    return answers > 0 ? `${part} (óunnin svör: ${answers})` : part
  })
  return `Huginn: ${parts.join(', ')}`
}

// Under the title of pull and STATUS.md. The groups follow waiting_on, while
// the session start line counts the lines of "Hjá þér núna", so the numbers
// can differ.
export const STATUS_NOTE =
  'Flokkað eftir því hver á næsta leik (waiting_on). Upphafslína lotunnar telur línur í "Hjá þér núna": virk handtök, ósvaraðar spurningar og spjöld sem bíða án handtaks. Frestað og Í bið telja ekki.'

const NOT_LISTED = 'Ekki talið upp hér, sjá huginn pull --all.'

// Groups in fixed order (ruling R2), empty groups left out. On top the answers
// no session has handled yet. Snoozed cards on the given day leave their
// status group for "Frestað", before "Í bið". By default those two are only
// counted and an open action is one short line; with all everything is listed.
export function statusMarkdown(data, participants, { today, all = false } = {}) {
  const day = boardToday(boardOf(data), '', today)
  const open = (data.items ?? []).filter(isOpen)
  const active = open.filter((i) => !day.snoozed.has(i.id))
  const groups = []
  const add = (heading, items) => {
    if (items.length) groups.push({ heading, items })
  }
  const count = (heading, items) => {
    if (items.length) groups.push({ heading: `${heading} (${items.length})`, items: [], note: NOT_LISTED })
  }
  const status = (s) => active.filter((i) => i.status === s)

  add('Nýtt', status('new'))
  const waiting = status('waiting')
  add('Bíður ákvörðunar', waiting.filter((i) => !i.waiting_on))
  const waitedOn = new Set(waiting.filter((i) => i.waiting_on).map((i) => i.waiting_on))
  for (const userId of waitingOrder(waitedOn, participants)) {
    add(waitingHeading(userId, participants), waiting.filter((i) => i.waiting_on === userId))
  }
  add('Tilbúið til byggingar', status('ready'))
  add('Í byggingu', status('building'))
  const snoozed = open.filter((i) => day.snoozed.has(i.id))
  const parked = status('parked')
  if (all) {
    add('Frestað', snoozed)
    add('Í bið', parked)
  } else {
    count('Frestað', snoozed)
    count('Í bið', parked)
  }

  const answers = unhandledAnswers(data)
  const lines = [`# Staða: ${oneLine(data.project?.name)}`, '']
  if (!groups.length && !answers.length) {
    lines.push('Ekkert opið verk.', '')
    return lines.join('\n')
  }
  lines.push(STATUS_NOTE, '')
  if (answers.length) {
    lines.push('## Svarað síðan síðast', ...answers.map((a) => answerLine(a, data, participants)), '')
  }
  if (!groups.length) lines.push('Ekkert opið verk.', '')
  for (const { heading, items, note } of groups) {
    lines.push(`## ${heading}`)
    if (note) lines.push(note)
    const sorted = [...items].sort((a, b) => stampValue(b.updated_at) - stampValue(a.updated_at) || byId(a, b))
    for (const item of sorted) {
      const snooze = day.snoozed.get(item.id) ?? null
      lines.push(`- ${itemLine(item, participants, snooze)}`, ...subLines(item, data, participants, all, today))
    }
    lines.push('')
  }
  return lines.join('\n')
}

// pull --since: items changed at or after the stamp, with the rows that hang
// on them. Board structure (project, participants, packages, modules) stays.
export function filterSince(data, since) {
  const from = Date.parse(since)
  const items = data.items.filter((i) => stampValue(i.updated_at) >= from)
  const ids = new Set(items.map((i) => i.id))
  const onItem = (rows) => rows.filter((r) => ids.has(r.item_id))
  const plans = onItem(data.plans)
  const planIds = new Set(plans.map((p) => p.id))
  return {
    ...data,
    items,
    plans,
    files: onItem(data.files),
    questions: onItem(data.questions),
    actions: onItem(data.actions),
    rulings: data.rulings.filter((r) => planIds.has(r.plan_id)),
    comments: data.comments.filter((c) => (c.item_id ? ids.has(c.item_id) : stampValue(c.created_at) >= from)),
    events: data.events.filter((e) => stampValue(e.created_at) >= from),
    reads: onItem(data.reads),
  }
}
