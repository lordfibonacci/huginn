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
