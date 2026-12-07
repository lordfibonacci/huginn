import { isSnoozed, itemSnooze } from './snooze.mjs'

function lineId(l) {
  if (l.kind === 'action') return l.action.id
  if (l.kind === 'question') return l.question.id
  return l.item.id
}

function byAge(a, b) {
  if (a.at !== b.at) {
    if (a.at === null) return 1
    if (b.at === null) return -1
    return a.at < b.at ? -1 : 1
  }
  const x = lineId(a)
  const y = lineId(b)
  return x < y ? -1 : x > y ? 1 : 0
}

// What the viewer has to do now, oldest first.
export function mineNow(board, userId, today) {
  const lines = []
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped' || item.status === 'parked') continue
    if (isSnoozed(item.snoozed_until, today)) continue
    const actions = board.actions.filter((a) => a.item_id === item.id)
    const questions = board.questions.filter((q) => q.item_id === item.id)
    let owned = false
    for (const a of actions) {
      if (a.done_at !== null || a.owner !== userId) continue
      owned = true
      if (isSnoozed(a.snoozed_until, today)) continue
      lines.push({ kind: 'action', item, action: a, at: a.created_at })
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
      itemSnooze(item, board.actions, board.questions, today) === null
    ) {
      lines.push({ kind: 'item', item, at: item.created_at })
    }
  }
  return lines.sort(byAge)
}

export function boardToday(board, viewerId, today) {
  const mine = new Set()
  const mineCount = new Map()
  for (const l of mineNow(board, viewerId, today)) {
    mine.add(l.item.id)
    if (l.kind !== 'item') mineCount.set(l.item.id, (mineCount.get(l.item.id) ?? 0) + 1)
  }
  const snoozed = new Map()
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped' || item.status === 'parked') continue
    const s = itemSnooze(item, board.actions, board.questions, today)
    if (s !== null) snoozed.set(item.id, s)
  }
  return { today, mine, mineCount, snoozed }
}

export const NO_TODAY = { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map() }
