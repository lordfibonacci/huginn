import { isSnoozed, itemSnooze, type Snooze } from './snooze'
import type { Action, BoardData, Item, Question } from './types'

export type MineLine =
  | { kind: 'action'; item: Item; action: Action; at: string | null }
  | { kind: 'question'; item: Item; question: Question; at: string | null }
  | { kind: 'item'; item: Item; at: string | null }

export type MineBoard = Pick<BoardData, 'items' | 'actions' | 'questions'>

function lineId(l: MineLine): string {
  if (l.kind === 'action') return l.action.id
  if (l.kind === 'question') return l.question.id
  return l.item.id
}

function byAge(a: MineLine, b: MineLine): number {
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
export function mineNow(board: MineBoard, userId: string, today: string): MineLine[] {
  const lines: MineLine[] = []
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

export const MINE_DONE_DAYS = 7

// The viewer's open actions that do not show in mineNow because they are snoozed
// or sit on a card snoozed by its own day. Soonest wake day first, then id.
export function mineSnoozed(
  board: MineBoard,
  userId: string,
  today: string,
): { action: Action; item: Item; until: string; reason: string | null }[] {
  const out: { action: Action; item: Item; until: string; reason: string | null }[] = []
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped' || item.status === 'parked') continue
    const cardSnoozed = isSnoozed(item.snoozed_until, today)
    for (const a of board.actions) {
      if (a.item_id !== item.id || a.done_at !== null || a.owner !== userId) continue
      const actSnoozed = isSnoozed(a.snoozed_until, today)
      if (!cardSnoozed && !actSnoozed) continue
      // The later day wins and its reason goes with it; on a tie the card's.
      if (cardSnoozed && (!actSnoozed || (item.snoozed_until as string) >= (a.snoozed_until as string))) {
        out.push({ action: a, item, until: item.snoozed_until as string, reason: item.snooze_reason })
      } else {
        out.push({ action: a, item, until: a.snoozed_until as string, reason: a.snooze_reason })
      }
    }
  }
  return out.sort((x, y) =>
    x.until !== y.until ? (x.until < y.until ? -1 : 1) : x.action.id < y.action.id ? -1 : x.action.id > y.action.id ? 1 : 0,
  )
}

// The viewer's actions closed in the last MINE_DONE_DAYS days, not cancelled, newest first.
export function mineDone(board: MineBoard, userId: string, now: number): { action: Action; item: Item }[] {
  const oldest = now - MINE_DONE_DAYS * 86400000
  const byId = new Map(board.items.map((i) => [i.id, i]))
  const out: { action: Action; item: Item; at: number }[] = []
  for (const a of board.actions) {
    if (a.owner !== userId || a.done_at === null || a.cancelled) continue
    const item = byId.get(a.item_id)
    if (item === undefined) continue
    const at = Date.parse(a.done_at)
    if (Number.isNaN(at) || at < oldest) continue
    out.push({ action: a, item, at })
  }
  return out
    .sort((x, y) => (x.at !== y.at ? y.at - x.at : x.action.id < y.action.id ? -1 : x.action.id > y.action.id ? 1 : 0))
    .map(({ action, item }) => ({ action, item }))
}

export type BoardToday = {
  today: string
  mine: Set<string> // ids of items with at least one line for the viewer
  mineCount: Map<string, number> // action and question lines per item id, items without one are absent
  snoozed: Map<string, Snooze> // open items that are snoozed today, by id
}

export function boardToday(board: MineBoard, viewerId: string, today: string): BoardToday {
  const mine = new Set<string>()
  const mineCount = new Map<string, number>()
  for (const l of mineNow(board, viewerId, today)) {
    mine.add(l.item.id)
    if (l.kind !== 'item') mineCount.set(l.item.id, (mineCount.get(l.item.id) ?? 0) + 1)
  }
  const snoozed = new Map<string, Snooze>()
  for (const item of board.items) {
    if (item.status === 'done' || item.status === 'dropped' || item.status === 'parked') continue
    const s = itemSnooze(item, board.actions, board.questions, today)
    if (s !== null) snoozed.set(item.id, s)
  }
  return { today, mine, mineCount, snoozed }
}

export const NO_TODAY: BoardToday = { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map() }
