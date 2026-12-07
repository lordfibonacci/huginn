// Copies of helpers from src/vinnubord/lib/status.ts (ruling R3). Plain node
// cannot import the TypeScript source, so parity.test.mjs asserts these agree.

export const STATUS_NAMES = {
  new: 'Nýtt',
  waiting: 'Bíður',
  ready: 'Tilbúið til byggingar',
  building: 'Í byggingu',
  parked: 'Í bið',
  done: 'Lokið',
  dropped: 'Hætt við',
}

// Plan status names, shared by the write commands and the mirror.
export const PLAN_NAMES = { todo: 'Á eftir', building: 'Í byggingu', done: 'Lokið' }

// A closed item stays on the board CLOSED_LINGER_DAYS days after closed_at.
// Copies of the web rule, parity pinned.
export const CLOSED_LINGER_DAYS = 3

export function isOpen(item) {
  return item.status !== 'done' && item.status !== 'dropped'
}

// A closed item without closed_at, or with one that does not parse, is off.
export function isOnBoard(item, now = Date.now()) {
  if (isOpen(item)) return true
  if (!item.closed_at) return false
  const closed = Date.parse(item.closed_at)
  if (Number.isNaN(closed)) return false
  return now - closed <= CLOSED_LINGER_DAYS * 86_400_000
}

function isServiceUser(userId, participants) {
  if (!userId) return false
  return participants.some((p) => p.user_id === userId && p.is_service)
}

// itemTone from the web with no viewer: the CLI output and STATUS.md are
// shared, so nothing is coral ("waits for you"). snoozed is a Map of item id to
// snooze (or null): an open item in it is stone, lilac when the snooze carries
// waitsFor (a card that waits on someone outside Huginn; a parked card stays stone). asked is a Set of item ids that
// wait on the service user because of a question in an action.
export function toneOf(item, participants, snoozed = null, asked = null) {
  const snooze = isOpen(item) ? snoozed?.get(item.id) : null
  if (snooze) return snooze.waitsFor && item.status !== 'parked' ? 'lilac' : 'stone'
  if (isOpen(item) && asked?.has(item.id)) return 'gold'
  switch (item.status) {
    case 'new':
      return 'gold'
    case 'waiting':
      return isServiceUser(item.waiting_on, participants) ? 'gold' : 'lilac'
    case 'ready':
    case 'building':
      return 'teal'
    default:
      return 'stone'
  }
}
