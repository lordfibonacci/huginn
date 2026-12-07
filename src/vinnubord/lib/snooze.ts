import type { Action, Item, Question } from './types'

export const SNOOZE_BACK_DAYS = 2

export type Snooze = { until: string; reason: string | null }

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
  if (isSnoozed(item.snoozed_until, today)) return { until: item.snoozed_until as string, reason: item.snooze_reason }
  if (item.status !== 'waiting' || item.waiting_on === null) return null
  const open = actions.filter((a) => a.item_id === item.id && a.done_at === null)
  if (!open.some((a) => a.owner === item.waiting_on)) return null
  if (!open.every((a) => isSnoozed(a.snoozed_until, today))) return null
  if (questions.some((q) => q.item_id === item.id && q.answer === null)) return null
  const first = open.reduce((a, b) => ((b.snoozed_until as string) < (a.snoozed_until as string) ? b : a))
  return { until: first.snoozed_until as string, reason: first.snooze_reason }
}
