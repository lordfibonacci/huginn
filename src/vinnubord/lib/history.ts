import { actionParts } from './actions'
import { snoozeDay } from './snooze'
import { PLAN_STATUS_NAMES, STATUS_NAMES } from './status'
import type { Action, Comment, Event, ItemStatus, PlanStatus } from './types'

// The "Saga" tab: trigger written events and comments of one item in one
// timeline, newest first.

export type HistoryEntry =
  | { type: 'event'; id: string; at: string | null; actor: string | null; event: Event }
  | { type: 'comment'; id: string; at: string | null; actor: string; comment: Comment }

function timeOf(at: string | null): number {
  if (!at) return Number.NEGATIVE_INFINITY
  const t = Date.parse(at)
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t
}

// How many entries the Saga tab shows at first, and how many older ones each
// press of "Sjá fleiri" adds.
export const HISTORY_PAGE = 15

export function itemHistory(events: Event[], comments: Comment[], itemId: string): HistoryEntry[] {
  const entries: HistoryEntry[] = [
    // comment.added is left out: the comment itself is in the timeline.
    ...events
      .filter((e) => e.item_id === itemId && e.kind !== 'comment.added')
      .map((e): HistoryEntry => ({ type: 'event', id: e.id, at: e.created_at, actor: e.actor, event: e })),
    ...comments
      .filter((c) => c.item_id === itemId)
      .map((c): HistoryEntry => ({ type: 'comment', id: c.id, at: c.created_at, actor: c.user_id, comment: c })),
  ]
  // Sorted oldest first, then turned around. Array.prototype.sort is stable, so equal
  // times keep the order above before the turn: the result is the exact mirror of the
  // oldest first order, inside one millisecond too, and an entry with no time is last.
  return entries.sort((a, b) => timeOf(a.at) - timeOf(b.at)).reverse()
}

// What the Saga tab draws of a newest first history: the newest `shown` entries, and
// how many older ones are left behind "Sjá fleiri".
export function historyWindow(entries: HistoryEntry[], shown: number): { visible: HistoryEntry[]; rest: number } {
  const visible = entries.slice(0, Math.max(0, shown))
  return { visible, rest: entries.length - visible.length }
}

// The card's own events (read once when its panel opens) and the board's events as
// one list of that card's events, without doubles, oldest first. An event only the
// board holds happened after the card's read and is kept; the board's copy of an
// event wins. Events are stamped at microsecond precision but Date.parse keeps
// milliseconds: within one millisecond the stamp string decides (PostgREST writes
// every stamp with +00:00 and trimmed fractions, so string order is time order),
// then the id.
export function mergeItemEvents(own: Event[], board: Event[], itemId: string): Event[] {
  const byId = new Map<string, Event>()
  for (const e of own) if (e.item_id === itemId) byId.set(e.id, e)
  for (const e of board) if (e.item_id === itemId) byId.set(e.id, e)
  const cmp = (x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0)
  return [...byId.values()].sort(
    (a, b) => timeOf(a.created_at) - timeOf(b.created_at) || cmp(a.created_at ?? '', b.created_at ?? '') || cmp(a.id, b.id),
  )
}

// One event as an i18n key under vinnubord.history plus its parameters.
// fields lists the changed columns of item.updated and action.updated,
// translated by the caller.
export type EventLine = { key: string; params: Record<string, string>; fields: string[] }

const SIMPLE: Record<string, string> = {
  'item.created': 'itemCreated',
  'plan.added': 'planAdded',
  'question.asked': 'questionAsked',
  'question.answered': 'questionAnswered',
  'action.added': 'actionAdded',
  'action.done': 'actionDone',
  'action.cancelled': 'actionCancelled',
  'ruling.added': 'rulingAdded',
  'comment.added': 'commentAdded',
  'analysis.done': 'analysisDone',
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}

function fieldsOf(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((f): f is string => typeof f === 'string') : []
}

function itemStatusName(v: unknown): string {
  const s = str(v)
  return s && s in STATUS_NAMES ? STATUS_NAMES[s as ItemStatus] : '?'
}

function planStatusName(v: unknown): string {
  const s = str(v)
  return s && s in PLAN_STATUS_NAMES ? PLAN_STATUS_NAMES[s as PlanStatus] : '?'
}

export function describeEvent(event: Event, nameOf: (userId: string | null) => string): EventLine {
  const data = event.data ?? {}
  const line = (key: string, params: Record<string, string> = {}, fields: string[] = []): EventLine => ({
    key,
    params,
    fields,
  })

  switch (event.kind) {
    case 'item.status': {
      // A move into waiting, or a change of who it waits on, names the person.
      if (data.to === 'waiting' && str(data.waiting_on)) {
        return line('itemWaiting', { who: nameOf(str(data.waiting_on)) })
      }
      return line('itemStatus', { from: itemStatusName(data.from), to: itemStatusName(data.to) })
    }
    case 'item.updated':
      return line('itemUpdated', {}, fieldsOf(data.fields))
    case 'action.updated':
      return line('actionUpdated', {}, fieldsOf(data.fields))
    case 'action.done': {
      if (data.answer === 'yes') return line('actionAnswered', { answer: 'Já' })
      if (data.answer === 'no') return line('actionAnswered', { answer: 'Nei' })
      if (str(data.answer_text)) return line('actionAnsweredText')
      return line('actionDone')
    }
    case 'action.snoozed':
    case 'item.snoozed': {
      const until = str(data.until)
      const who = event.kind === 'item.snoozed' ? str(data.waits_for) : null
      if (who !== null) return line('itemWaitsFor', until ? { who, day: snoozeDay(until) } : { who })
      return line(event.kind === 'action.snoozed' ? 'actionSnoozed' : 'itemSnoozed', until ? { day: snoozeDay(until) } : {})
    }
    case 'action.woken':
      return line('actionWoken')
    case 'item.woken':
      return line('itemWoken')
    case 'plan.status':
      return line('planStatus', { to: planStatusName(data.to) })
    case 'file.added':
      return line('fileAdded', { name: str(data.name) ?? '?' })
    case 'file.updated':
      return line('fileUpdated', { name: str(data.name) ?? '?' })
    case 'analysis.failed': {
      // The reason shows after a colon. Without one the bare line has none.
      const error = str(data.error)?.trim() ?? ''
      return error === '' ? line('analysisFailedBare') : line('analysisFailed', { error })
    }
    default: {
      const key = SIMPLE[event.kind]
      return key ? line(key) : line('other', { kind: event.kind })
    }
  }
}

// The line of a comment. A message written inside an action names it; a
// question by a person reads as asked (asks on the service user's messages has no meaning).
export type CommentLine = { key: 'commentAdded' | 'commentInAction' | 'askedInAction'; params: Record<string, string> }

export function commentLine(comment: Comment, actions: Action[], serviceId: string | null): CommentLine {
  if (comment.action_id === null) return { key: 'commentAdded', params: {} }
  const action = actions.find((a) => a.id === comment.action_id)
  const title = action ? actionParts(action).title : '?'
  const key = comment.asks && comment.user_id !== serviceId ? 'askedInAction' : 'commentInAction'
  return { key, params: { title } }
}
