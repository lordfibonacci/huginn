export const SNOOZE_BACK_DAYS = 2
export const WAITS_FOR_MAX = 80

const MONTHS = ['jan.', 'feb.', 'mars', 'apr.', 'maí', 'júní', 'júlí', 'ág.', 'sept.', 'okt.', 'nóv.', 'des.']

// UTC 'YYYY-MM-DD'
export function dayOf(now) {
  return new Date(now).toISOString().slice(0, 10)
}

export function isSnoozed(until, today) {
  return until !== null && until > today
}

// The day has come and is at most SNOOZE_BACK_DAYS ago.
export function isBack(until, today) {
  if (until === null || until > today) return false
  const oldest = dayOf(Date.parse(`${today}T00:00:00Z`) - SNOOZE_BACK_DAYS * 86400000)
  return until >= oldest
}

// '2026-12-14' -> '14. des.'
export function snoozeDay(until) {
  const [, m, d] = until.split('-')
  return `${Number(d)}. ${MONTHS[Number(m) - 1]}`
}

export function itemSnooze(item, actions, questions, today) {
  if (isSnoozed(item.snoozed_until, today)) {
    const who = (item.waits_for ?? '').trim()
    return { until: item.snoozed_until, reason: item.snooze_reason, ...(who !== '' ? { waitsFor: who } : {}) }
  }
  if (item.status !== 'waiting' || item.waiting_on === null) return null
  const open = actions.filter((a) => a.item_id === item.id && a.done_at === null)
  if (!open.some((a) => a.owner === item.waiting_on)) return null
  if (!open.every((a) => isSnoozed(a.snoozed_until, today))) return null
  if (questions.some((q) => q.item_id === item.id && q.answer === null)) return null
  const first = open.reduce((a, b) => (b.snoozed_until < a.snoozed_until ? b : a))
  return { until: first.snoozed_until, reason: first.snooze_reason }
}
