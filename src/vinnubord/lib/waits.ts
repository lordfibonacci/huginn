import { dayOf, snoozeDay } from './snooze'
import type { Event, Item } from './types'

// "Fyrri bið" on the Staða tab: the earlier waits on someone outside Huginn, read out
// of the card's own events (spec 2026-12-08, 5.9). Nothing is stored. An item.snoozed
// event with waits_for begins a wait. It ended on its day, or earlier on the day of
// the next item.snoozed or item.woken event of the card. The same name again before
// that is the same wait.

export const PAST_WAITS_SHOWN = 3

// from and to are UTC days like every snooze day. id is the event that began the wait.
export type PastWait = { id: string; who: string; reason: string | null; from: string; to: string }

const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

function text(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

// Newest first. today is the board's UTC day, never the clock.
export function pastWaits(events: Event[], item: Pick<Item, 'id' | 'waits_for'>, today: string): PastWait[] {
  const marks = events
    .filter((e) => e.item_id === item.id && (e.kind === 'item.snoozed' || e.kind === 'item.woken'))
    .map((e) => ({ e, at: Date.parse(e.created_at ?? '') }))
    .filter((m) => !Number.isNaN(m.at))
    .sort((a, b) => a.at - b.at || (a.e.id < b.e.id ? -1 : a.e.id > b.e.id ? 1 : 0))

  const waits: PastWait[] = []
  // The wait nothing has ended yet, if any.
  let running: PastWait | null = null
  for (const { e, at } of marks) {
    const day = dayOf(at)
    const data = e.data ?? {}
    const who = e.kind === 'item.snoozed' ? text(data.waits_for) : ''
    const until = e.kind === 'item.snoozed' && DAY.test(text(data.until)) ? text(data.until) : null
    const reason = text(data.reason) === '' ? null : text(data.reason)
    if (running) {
      if (until !== null && who === running.who && day < running.to) {
        // The same name again before the earlier wait ended: one wait, to the later day.
        running.to = until
        running.reason = reason ?? running.reason
        continue
      }
      // Anything else ends it: on its day, or on this day when that is earlier.
      if (day < running.to) running.to = day
      running = null
    }
    if (who !== '' && until !== null) {
      running = { id: e.id, who, reason, from: day, to: until }
      waits.push(running)
    }
  }
  if (running) {
    // Nothing ended the newest wait. While the card still carries its name it is the
    // wait the Staða tab shows as running or as "Komið aftur": not history yet.
    if (text(item.waits_for) === running.who) waits.pop()
    else if (today < running.to) running.to = today
  }
  // A day written by hand can lie before the start.
  for (const w of waits) if (w.to < w.from) w.to = w.from
  return waits.reverse()
}

// The days of a wait as its line prints them: '27. nóv.' and '4. des.'. to is null
// when the wait began and ended on the same day. The year follows the last day when
// the wait did not end in the year of today.
export function waitDays(wait: Pick<PastWait, 'from' | 'to'>, today: string): { from: string; to: string | null } {
  const year = wait.to.slice(0, 4) === today.slice(0, 4) ? '' : ` ${wait.to.slice(0, 4)}`
  if (wait.from === wait.to) return { from: snoozeDay(wait.from) + year, to: null }
  return { from: snoozeDay(wait.from), to: snoozeDay(wait.to) + year }
}
