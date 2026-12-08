import { KIND_LABEL, actionParts, answerText } from './actions.mjs'
import { STATUS_NAMES, isOpen, toneOf } from './status.mjs'
import { boardToday, mineAsked, mineNow } from './mine.mjs'
import { isSnoozed } from './snooze.mjs'
import { EMPTY_MESSAGE, messageText, pictureLines, picturesByComment } from './files.mjs'
import { askOf, pendingAsks, replyOf, serviceIdOf, threadsByAction } from './thread.mjs'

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

// "Bíður: Karen hjá Brynju, gá aftur 2026-12-21 (Tilboð sent)", the bracket only with a reason.
function waitText({ waitsFor, until, reason }) {
  const why = oneLine(reason)
  return `Bíður: ${oneLine(waitsFor)}, gá aftur ${oneLine(until)}${why ? ` (${why})` : ''}`
}

// "[tone] titill, staða, hver, hvenær #id". Who is the participant a waiting item
// waits on, otherwise the creator. When is updated_at. With a snooze ({ until,
// reason }) the status reads "Frestað til ..." and the tone is stone; with
// waitsFor on the snooze it reads "Bíður: <name>, gá aftur <day>" and the tone is
// lilac. With asked (and no snooze) the card reads "bíður <service user>, spurt í
// handtaki".
export function itemLine(item, participants, snooze = null, asked = false) {
  const isAsked = asked && !snooze
  const who = isAsked
    ? `bíður ${shortOf(serviceIdOf(participants), participants)}, spurt í handtaki`
    : item.status === 'waiting' && item.waiting_on
      ? `bíður ${shortOf(item.waiting_on, participants)}`
      : `frá ${shortOf(item.created_by, participants)}`
  const status = snooze
    ? snooze.waitsFor
      ? waitText(snooze)
      : snoozeText(snooze.until, snooze.reason, 'Frestað')
    : STATUS_NAMES[item.status] ?? oneLine(item.status)
  const tone = toneOf(item, participants, snooze ? new Map([[item.id, snooze]]) : null, isAsked ? new Set([item.id]) : null)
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

// Default view: owner, kind, the mark (spurt when a question is pending, Claude
// svaraði when the service user has answered) and title. With all: the snooze,
// the whole text, the advice and the edit mark too.
function actionLine(action, participants, all, today, threads, serviceId) {
  const parts = partsOf(action)
  const thread = threads.get(action.id) ?? []
  const mark = askOf(action, thread, serviceId).length > 0
    ? ', spurt'
    : replyOf(action, thread, serviceId) !== null
      ? ', Claude svaraði'
      : ''
  const head = `  - Handtak, ${shortOf(action.owner, participants)}${kindPart(action)}${mark}`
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

function subLines(item, data, participants, all, today, threads, serviceId) {
  const byCreated = (a, b) => stampValue(a.created_at) - stampValue(b.created_at) || byId(a, b)
  const open = (data.actions ?? []).filter((a) => a.item_id === item.id && a.done_at === null).sort(byCreated)
  const shown = all ? open : open.filter((a) => !isSnoozed(a.snoozed_until ?? null, today))
  const actions = shown.map((a) => actionLine(a, participants, all, today, threads, serviceId))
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
function answerLine(action, data, participants, threads, serviceId, pictures = new Map()) {
  const item = (data.items ?? []).find((i) => i.id === action.item_id)
  const card = item ? `${oneLine(item.title)} #${shortId(item.id)}` : `? #${shortId(action.item_id)}`
  const title = oneLine(partsOf(action).title)
  const answer = answerText(action, oneLine).replace(/[.!?]$/, '')
  const line = `- ${shortOf(action.done_by, participants)}, ${oneLine(iso(action.done_at))}: ${answer}. ${title} (${card}) #${shortId(action.id)}`
  const pending = pendingAsks(action, threads.get(action.id) ?? [], serviceId)
  if (pending.length === 0) return [line]
  return [
    `${line}, ósvöruð spurning í þræði`,
    ...pending.flatMap((q) => {
      const pics = pictures.get(q.id) ?? []
      return [
        `  - Spurning, ${shortOf(q.user_id, participants)}, ${oneLine(iso(q.created_at))}:${messageText(oneLine(q.body), pics)} #${shortId(q.id)}`,
        ...pictureLines(pics, '    '),
      ]
    }),
  ]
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
  const board = boardOf(data)
  const pictures = picturesByComment(data.files ?? [])
  const lines = mineNow(board, userId, today)
  const out = [`# Hjá ${name} núna (${lines.length})`, '']
  const footer = () => {
    if (userId === serviceIdOf(board.participants)) return
    const asked = mineAsked(board, userId)
    if (!asked.length) return
    out.push(`## Spurt, bíður Claude (${asked.length})`)
    for (const { action, item } of asked) {
      const snoozed = isSnoozed(action.snoozed_until ?? null, today) ? `, frestað til ${oneLine(action.snoozed_until)}` : ''
      out.push(`- ${oneLine(partsOf(action).title)} #${shortId(action.id)}, ${oneLine(item.title)} #${shortId(item.id)}${snoozed}`)
    }
    out.push('')
  }
  if (!lines.length) {
    out.push('Ekkert bíður.', '')
    footer()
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
      if (l.reply) out.push(`   Claude svaraði ${oneLine(iso(l.reply.created_at))}: ${oneLine(l.reply.body)}`)
    } else if (l.kind === 'ask') {
      out.push(`${n} Spurt í handtaki: ${oneLine(partsOf(l.action).title)} #${shortId(l.action.id)}`, card)
      for (const q of l.asks) {
        const pics = pictures.get(q.id) ?? []
        out.push(`   ${shortOf(q.user_id, participants)}, ${oneLine(iso(q.created_at))}:${messageText(oneLine(q.body), pics)} #${shortId(q.id)}`)
        out.push(...pictureLines(pics, '     '))
      }
    } else if (l.kind === 'question') {
      out.push(`${n} Spurning: ${oneLine(l.question.body)} #${shortId(l.question.id)}`, card)
    } else {
      out.push(`${n} Spjald bíður: ${oneLine(l.item.title)} #${shortId(l.item.id)}`)
      out.push('   Ekkert handtak eða spurning á þér á þessu spjaldi.')
    }
    out.push('')
  })
  footer()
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

// What waits for an answer from the service user: pending questions in the
// threads of open actions on open cards, and card chat (no action_id) whose
// newest message is not the service user's. A pure function of data.
export function unanswered(data) {
  const items = data.items ?? []
  const open = new Map(items.filter(isOpen).map((i) => [i.id, i]))
  const comments = data.comments ?? []
  const serviceId = serviceIdOf(data.participants ?? [])
  const threads = threadsByAction(comments)
  const asks = []
  for (const action of data.actions ?? []) {
    const item = open.get(action.item_id)
    if (!item) continue
    const pending = askOf(action, threads.get(action.id) ?? [], serviceId)
    if (pending.length) asks.push({ item, action, asks: pending })
  }
  asks.sort((a, b) => stampValue(a.asks[0].created_at) - stampValue(b.asks[0].created_at) || byId(a.action, b.action))
  const newest = new Map()
  for (const c of comments) {
    if (c.action_id || !open.has(c.item_id)) continue
    const best = newest.get(c.item_id)
    if (!best || stampValue(c.created_at) > stampValue(best.created_at) || (stampValue(c.created_at) === stampValue(best.created_at) && c.id > best.id)) {
      newest.set(c.item_id, c)
    }
  }
  const chat = [...newest.entries()]
    .filter(([, comment]) => serviceId === null || comment.user_id !== serviceId)
    .map(([itemId, comment]) => ({ item: open.get(itemId), comment }))
    .sort((a, b) => stampValue(a.comment.created_at) - stampValue(b.comment.created_at) || byId(a.item, b.item))
  return { asks, chat, pictures: picturesByComment(data.files ?? []) }
}

export function unansweredJson(u) {
  const messageJson = (c) => ({
    id: c.id,
    user_id: c.user_id,
    created_at: c.created_at,
    body: c.body,
    pictures: (u.pictures?.get(c.id) ?? []).map((f) => ({ id: f.id, name: f.name })),
  })
  return {
    asks: u.asks.map(({ item, action, asks }) => ({
      item_id: item.id,
      item_title: item.title,
      action_id: action.id,
      action_title: partsOf(action).title,
      questions: asks.map(messageJson),
    })),
    chat: u.chat.map(({ item, comment }) => ({ item_id: item.id, item_title: item.title, comment: messageJson(comment) })),
  }
}

// A body in full: its own lines, each made safe and indented, empty lines dropped.
function bodyLines(text) {
  return String(text ?? '')
    .split(/\r\n?|\n/)
    .map((l) => oneLine(l))
    .filter(Boolean)
    .map((l) => `    ${l}`)
}

export function unansweredText(u, participants) {
  if (!u.asks.length && !u.chat.length) return 'Ósvarað: ekkert.'
  const message = (word, c) => {
    const head = `  ${word} #${shortId(c.id)}, ${shortOf(c.user_id, participants)}, ${oneLine(iso(c.created_at))}:`
    const body = bodyLines(c.body)
    const pics = pictureLines(u.pictures?.get(c.id) ?? [], '    ')
    if (!body.length && !pics.length) return [head, `    ${EMPTY_MESSAGE}`]
    return [head, ...body, ...pics]
  }
  const out = [`# Ósvarað (${u.asks.length + u.chat.length})`, '']
  if (u.asks.length) {
    out.push(`## Spurt í handtökum (${u.asks.length})`, '')
    for (const { item, action, asks } of u.asks) {
      out.push(`- Spjald: ${oneLine(item.title)} #${shortId(item.id)}`)
      out.push(`  Handtak: ${oneLine(partsOf(action).title)} #${shortId(action.id)}`)
      for (const q of asks) out.push(...message('Spurning', q))
      out.push('')
    }
  }
  if (u.chat.length) {
    out.push(`## Ósvarað spjall á spjöldum (${u.chat.length})`, '')
    for (const { item, comment } of u.chat) {
      out.push(`- Spjald: ${oneLine(item.title)} #${shortId(item.id)}`, ...message('Skilaboð', comment), '')
    }
  }
  return out.join('\n')
}

// pull --brief (ruling R26): for each participant the number of lines in
// mineNow on the given day (active actions, open questions and waiting cards
// with nothing of theirs on them), in the order statusMarkdown lists the
// "Bíður <X>" groups. Every participant is listed, zero included. The service
// user's entry also carries answers (the number of unhandled answers), asks (the
// actions with a pending question) and chat (cards with unanswered chat).
export function briefCounts(data, participants, today) {
  const board = boardOf(data)
  const answers = unhandledAnswers(data).length
  const u = unanswered(data)
  const ids = waitingOrder(participants.map((p) => p.user_id), participants)
  return ids.map((userId) => {
    const p = participants.find((x) => x.user_id === userId)
    const entry = {
      short: p.short,
      display_name: p.display_name,
      count: mineNow(board, userId, today).length,
    }
    if (p.is_service) {
      entry.answers = answers
      entry.asks = u.asks.length
      entry.chat = u.chat.length
    }
    return entry
  })
}

// The one line the session start hook prints, e.g.
// "Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 9 bíða Heimis".
// The bracket holds only the parts above zero, in that order.
export function briefLine(counts) {
  if (!counts.length) return 'Huginn: enginn þátttakandi.'
  const parts = counts.map(({ short, display_name, count, answers, asks, chat }) => {
    const part = GENITIVE[short] ? `${count} bíða ${GENITIVE[short]}` : `${count} bíða: ${oneLine(display_name)}`
    const extra = []
    if (answers > 0) extra.push(`óunnin svör: ${answers}`)
    if (asks > 0) extra.push(`spurt: ${asks}`)
    if (chat > 0) extra.push(`ósvarað spjall: ${chat}`)
    return extra.length ? `${part} (${extra.join(', ')})` : part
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
  const serviceId = serviceIdOf(participants)
  const threads = threadsByAction(data.comments ?? [])
  const u = unanswered(data)
  const isAsked = (i) => day.asked.has(i.id)
  const groupOf = (i) => (isAsked(i) ? serviceId : i.waiting_on)
  const waitedOn = new Set(waiting.filter((i) => groupOf(i)).map(groupOf))
  for (const userId of waitingOrder(waitedOn, participants)) {
    add(waitingHeading(userId, participants), waiting.filter((i) => groupOf(i) === userId))
  }
  const snoozedAll = open.filter((i) => day.snoozed.has(i.id))
  add('Bíður utanaðkomandi', snoozedAll.filter((i) => day.snoozed.get(i.id)?.waitsFor))
  add('Tilbúið til byggingar', status('ready'))
  add('Í byggingu', status('building'))
  const snoozed = snoozedAll.filter((i) => !day.snoozed.get(i.id)?.waitsFor)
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
  if (!groups.length && !answers.length && !u.asks.length) {
    lines.push('Ekkert opið verk.', '')
    return lines.join('\n')
  }
  lines.push(STATUS_NOTE, '')
  if (answers.length) {
    lines.push('## Svarað síðan síðast', ...answers.flatMap((a) => answerLine(a, data, participants, threads, serviceId, u.pictures)), '')
  }
  if (u.asks.length) {
    lines.push('## Spurt í handtökum')
    for (const { item, action, asks } of u.asks) {
      const more = asks.length > 1 ? `, ${asks.length} spurningar` : ''
      lines.push(`- ${shortOf(asks[0].user_id, participants)}, ${oneLine(iso(asks[0].created_at))}${more}: ${oneLine(partsOf(action).title)} (${oneLine(item.title)} #${shortId(item.id)}) #${shortId(action.id)}`)
    }
    lines.push('')
  }
  if (!groups.length) lines.push('Ekkert opið verk.', '')
  for (const { heading, items, note } of groups) {
    lines.push(`## ${heading}`)
    if (note) lines.push(note)
    const sorted = [...items].sort((a, b) => stampValue(b.updated_at) - stampValue(a.updated_at) || byId(a, b))
    for (const item of sorted) {
      const snooze = day.snoozed.get(item.id) ?? null
      lines.push(`- ${itemLine(item, participants, snooze, isAsked(item))}`, ...subLines(item, data, participants, all, today, threads, serviceId))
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
