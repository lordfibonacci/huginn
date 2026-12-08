import type { Action, Item, Question } from './types'

export const SNOOZE_BACK_DAYS = 2

export const WAITS_FOR_MAX = 80

// waitsFor is there only when the card waits on someone outside Huginn: a
// snooze by the card's own day with a name on it. It then stays coloured on
// the board (status.ts); every other snooze is stone.
export type Snooze = { until: string; reason: string | null; waitsFor?: string }

const MONTHS = ['jan.', 'feb.', 'mars', 'apr.', 'maí', 'júní', 'júlí', 'ág.', 'sept.', 'okt.', 'nóv.', 'des.']

// UTC 'YYYY-MM-DD'
export function dayOf(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

export function isSnoozed(until: string | null, today: string): boolean {
  return until !== null && until > today
}

// The day has come and is at most SNOOZE_BACK_DAYS ago.
export function isBack(until: string | null, today: string): boolean {
  if (until === null || until > today) return false
  const oldest = dayOf(Date.parse(`${today}T00:00:00Z`) - SNOOZE_BACK_DAYS * 86400000)
  return until >= oldest
}

// '2026-12-14' -> '14. des.'
export function snoozeDay(until: string): string {
  const [, m, d] = until.split('-')
  return `${Number(d)}. ${MONTHS[Number(m) - 1]}`
}

export function itemSnooze(item: Item, actions: Action[], questions: Question[], today: string): Snooze | null {
  if (isSnoozed(item.snoozed_until, today)) {
    const who = (item.waits_for ?? '').trim()
    return { until: item.snoozed_until as string, reason: item.snooze_reason, ...(who !== '' ? { waitsFor: who } : {}) }
  }
  if (item.status !== 'waiting' || item.waiting_on === null) return null
  const open = actions.filter((a) => a.item_id === item.id && a.done_at === null)
  if (!open.some((a) => a.owner === item.waiting_on)) return null
  if (!open.every((a) => isSnoozed(a.snoozed_until, today))) return null
  if (questions.some((q) => q.item_id === item.id && q.answer === null)) return null
  const first = open.reduce((a, b) => ((b.snoozed_until as string) < (a.snoozed_until as string) ? b : a))
  return { until: first.snoozed_until as string, reason: first.snooze_reason }
}

export type ReaderSnooze = Snooze & { on: 'item' | 'action' }

// The snooze the action reader shows for an open action. The card's own snooze wins
// (spec 6: "Taka spjaldið upp núna" instead), even when the action is snoozed too;
// only then does the action's own snooze show. Null when closed or neither is snoozed.
export function readerSnooze(
  action: Pick<Action, 'done_at' | 'cancelled' | 'snoozed_until' | 'snooze_reason'>,
  item: Pick<Item, 'snoozed_until' | 'snooze_reason' | 'waits_for'>,
  today: string,
): ReaderSnooze | null {
  if (action.done_at !== null || action.cancelled) return null
  if (isSnoozed(item.snoozed_until, today)) {
    const who = (item.waits_for ?? '').trim()
    return { on: 'item', until: item.snoozed_until as string, reason: item.snooze_reason, ...(who !== '' ? { waitsFor: who } : {}) }
  }
  if (isSnoozed(action.snoozed_until, today)) return { on: 'action', until: action.snoozed_until as string, reason: action.snooze_reason }
  return null
}

// UTC day arithmetic on 'YYYY-MM-DD'.
export function addDays(day: string, n: number): string {
  return dayOf(Date.parse(`${day}T00:00:00Z`) + n * 86400000)
}

export type SnoozeChoice = { key: 'tomorrow' | 'days3' | 'week' | 'days10' | 'month'; until: string }

// Same day next month, clamped to that month's last day.
function nextMonth(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return dayOf(Date.UTC(y, m, Math.min(d, last)))
}

export function snoozeChoices(today: string): SnoozeChoice[] {
  return [
    { key: 'tomorrow', until: addDays(today, 1) },
    { key: 'days3', until: addDays(today, 3) },
    { key: 'week', until: addDays(today, 7) },
    { key: 'days10', until: addDays(today, 10) },
    { key: 'month', until: nextMonth(today) },
  ]
}
