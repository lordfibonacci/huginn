import { isSnoozed, itemSnooze } from './snooze.mjs'
import { askOf, replyOf, serviceIdOf, threadsByAction } from './thread.mjs'

function lineId(l) {
  if (l.kind === 'action' || l.kind === 'ask') return l.action.id
  if (l.kind === 'question') return l.question.id
  return l.item.id
}

function replyAt(l) {
  return l.kind === 'action' && l.reply ? (l.reply.created_at ?? '') : null
}

// Answered actions first, the newest answer first; then oldest first.
function byAge(a, b) {
  const ra = replyAt(a)
  const rb = replyAt(b)
  if (ra !== null || rb !== null) {
    if (rb === null) return -1
    if (ra === null) return 1
    if (ra !== rb) return ra > rb ? -1 : 1
  } else if (a.at !== b.at) {
    if (a.at === null) return 1
    if (b.at === null) return -1
    return a.at < b.at ? -1 : 1
  }
  const x = lineId(a)
  const y = lineId(b)
  return x < y ? -1 : x > y ? 1 : 0
}

// What the viewer has to do now. An open action with an unanswered question
// to the service user in its thread is the service user's line (kind ask),
// not its owner's, whatever is snoozed or parked: a question is never hidden.
export function mineNow(board, userId, today) {
  const serviceId = serviceIdOf(board.participants)
  const threads = threadsByAction(board.comments)
  const threadOf = (a) => threads.get(a.id) ?? []
  const lines = []
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped') continue
    const actions = board.actions.filter((a) => a.item_id === item.id)
    let asksHere = false
    if (serviceId !== null && userId === serviceId) {
      for (const a of actions) {
        const asks = askOf(a, threadOf(a), serviceId)
        if (asks.length === 0) continue
        asksHere = true
        lines.push({ kind: 'ask', item, action: a, asks, at: asks[0].created_at })
      }
    }
    if (item.status === 'parked') continue
    if (isSnoozed(item.snoozed_until, today)) continue
    const questions = board.questions.filter((q) => q.item_id === item.id)
    let owned = false
    for (const a of actions) {
      if (a.done_at !== null || a.owner !== userId) continue
      owned = true
      if (askOf(a, threadOf(a), serviceId).length > 0) continue
      if (isSnoozed(a.snoozed_until, today)) continue
      lines.push({ kind: 'action', item, action: a, at: a.created_at, reply: replyOf(a, threadOf(a), serviceId) })
    }
    let asked = false
    for (const q of questions) {
      if (q.answer !== null || q.asked_to !== userId) continue
      asked = true
      lines.push({ kind: 'question', item, question: q, at: q.created_at })
    }
    if (
      item.status === 'waiting' &&
      item.waiting_on === userId &&
      !owned &&
      !asked &&
      !asksHere &&
      itemSnooze(item, board.actions, board.questions, today) === null
    ) {
      // The stamp of a card line is the card's last move, the one its panel head shows.
      lines.push({ kind: 'item', item, at: item.updated_at || item.created_at })
    }
  }
  return lines.sort(byAge)
}

// The viewer's open actions that wait on the service user, on open cards,
// the oldest question first. A snoozed one is here, not in mineSnoozed.
export function mineAsked(board, userId) {
  const serviceId = serviceIdOf(board.participants)
  const threads = threadsByAction(board.comments)
  const byId = new Map(board.items.map((i) => [i.id, i]))
  const out = []
  for (const a of board.actions) {
    if (a.owner !== userId) continue
    const item = byId.get(a.item_id)
    if (item === undefined || item.status === 'done' || item.status === 'dropped') continue
    const asks = askOf(a, threads.get(a.id) ?? [], serviceId)
    if (asks.length > 0) out.push({ action: a, item, asks })
  }
  const at = (x) => x.asks[0].created_at ?? ''
  return out.sort((x, y) =>
    at(x) !== at(y) ? (at(x) < at(y) ? -1 : 1) : x.action.id < y.action.id ? -1 : x.action.id > y.action.id ? 1 : 0,
  )
}

// The card waits on a person, is not snoozed, and everything that person
// could do on it now waits on the service user: at least one of their open
// actions has an unanswered question, every other one is snoozed, and no
// question to them is open. Computed, never stored: waiting_on stays as it is.
export function itemAsked(item, board, threads, serviceId, today) {
  if (item.status !== 'waiting' || item.waiting_on === null || item.waiting_on === serviceId) return false
  if (itemSnooze(item, board.actions, board.questions, today) !== null) return false
  if (board.questions.some((q) => q.item_id === item.id && q.answer === null && q.asked_to === item.waiting_on)) return false
  const own = board.actions.filter((a) => a.item_id === item.id && a.done_at === null && a.owner === item.waiting_on)
  const asked = (a) => askOf(a, threads.get(a.id) ?? [], serviceId).length > 0
  return own.some(asked) && own.every((a) => asked(a) || isSnoozed(a.snoozed_until, today))
}

export function boardToday(board, viewerId, today) {
  const mine = new Set()
  const mineCount = new Map()
  for (const l of mineNow(board, viewerId, today)) {
    mine.add(l.item.id)
    if (l.kind !== 'item') mineCount.set(l.item.id, (mineCount.get(l.item.id) ?? 0) + 1)
  }
  const snoozed = new Map()
  const asked = new Set()
  const serviceId = serviceIdOf(board.participants)
  const threads = threadsByAction(board.comments)
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped' || item.status === 'parked') continue
    const s = itemSnooze(item, board.actions, board.questions, today)
    if (s !== null) snoozed.set(item.id, s)
    if (s === null && itemAsked(item, board, threads, serviceId, today)) asked.add(item.id)
  }
  return { today, mine, mineCount, snoozed, asked }
}

export const NO_TODAY = { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map(), asked: new Set() }
