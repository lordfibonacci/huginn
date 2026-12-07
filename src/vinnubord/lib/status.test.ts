import { describe, it, expect } from 'vitest'
import {
  BUCKET_TONE,
  CLOSED_LINGER_DAYS,
  countBucket,
  countsFor,
  isOnBoard,
  isOpen,
  itemStatusLabel,
  itemTone,
  wireMode,
} from './status'
import { NO_TODAY, type BoardToday } from './mine'
import type { Item, Participant } from './types'

const ME = 'u-me'
const OTHER = 'u-other'
const SVC = 'u-claude'

const participants: Participant[] = [
  { id: 'p1', created_at: null, project_id: 'pr', user_id: ME, display_name: 'Heimir', short: 'H', is_service: false },
  { id: 'p2', created_at: null, project_id: 'pr', user_id: OTHER, display_name: 'Árni', short: 'Á', is_service: false },
  { id: 'p3', created_at: null, project_id: 'pr', user_id: SVC, display_name: 'Claude', short: 'C', is_service: true },
]

function item(over: Partial<Item> = {}): Item {
  return {
    id: 'i1', created_at: null, project_id: 'pr', module_id: null, title: 'T', summary: null, body: null,
    status: 'new', waiting_on: null, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null, next_step: null,
    next_prompt: null, created_by: OTHER, updated_by: null, updated_at: '2026-01-01T00:00:00Z', closed_at: null, snoozed_until: null, snooze_reason: null, waits_for: null,
    ...over,
  }
}

const day = (over: Partial<BoardToday> = {}): BoardToday => ({ ...NO_TODAY, ...over })
const SNOOZED = day({ snoozed: new Map([['i1', { until: '2026-12-14', reason: null }]]) })

describe('itemTone', () => {
  it('new is gold', () => {
    expect(itemTone(item({ status: 'new' }), ME, participants, day())).toBe('gold')
  })
  it('a waiting item that is mine is coral, whoever it waits on', () => {
    expect(itemTone(item({ status: 'waiting', waiting_on: OTHER }), ME, participants, day({ mine: new Set(['i1']) }))).toBe('coral')
  })
  it('a new or building item that is mine is coral', () => {
    const d = day({ mine: new Set(['i1']) })
    expect(itemTone(item({ status: 'building' }), ME, participants, d)).toBe('coral')
    expect(itemTone(item({ status: 'new' }), ME, participants, d)).toBe('coral')
  })
  it('a snoozed item that is also in mine is still stone', () => {
    const d = day({ mine: new Set(['i1']), snoozed: SNOOZED.snoozed })
    expect(itemTone(item({ status: 'waiting', waiting_on: ME }), ME, participants, d)).toBe('stone')
    expect(itemTone(item({ status: 'building' }), ME, participants, d)).toBe('stone')
    expect(countBucket(item({ status: 'waiting', waiting_on: ME }), d)).toBe('parked')
    expect(countBucket(item({ status: 'building' }), d)).toBe('parked')
  })
  it('a waiting item on the viewer that is not mine now is lilac', () => {
    expect(itemTone(item({ status: 'waiting', waiting_on: ME }), ME, participants, day())).toBe('lilac')
  })
  it('waiting on service is gold', () => {
    expect(itemTone(item({ status: 'waiting', waiting_on: SVC }), ME, participants, day())).toBe('gold')
  })
  it('any open snoozed item is stone', () => {
    for (const status of ['new', 'waiting', 'ready', 'building', 'parked'] as const) {
      expect(itemTone(item({ status, waiting_on: ME }), ME, participants, SNOOZED), status).toBe('stone')
    }
  })
  it('ready and building are teal', () => {
    expect(itemTone(item({ status: 'ready' }), ME, participants, day())).toBe('teal')
    expect(itemTone(item({ status: 'building' }), ME, participants, day())).toBe('teal')
  })
  it('parked, done, dropped are stone', () => {
    expect(itemTone(item({ status: 'parked' }), ME, participants, day())).toBe('stone')
    expect(itemTone(item({ status: 'done' }), ME, participants, day())).toBe('stone')
    expect(itemTone(item({ status: 'dropped' }), ME, participants, day())).toBe('stone')
  })
})

describe('itemStatusLabel', () => {
  it('new shows creator short, with fallback', () => {
    expect(itemStatusLabel(item({ status: 'new', created_by: OTHER }), ME, participants, day())).toBe('Nýtt frá Á')
    expect(itemStatusLabel(item({ status: 'new', created_by: 'nobody' }), ME, participants, day())).toBe('Nýtt frá ?')
  })
  it('waiting labels', () => {
    expect(itemStatusLabel(item({ status: 'waiting', waiting_on: ME }), ME, participants, day())).toBe('Bíður þín')
    expect(itemStatusLabel(item({ status: 'waiting', waiting_on: OTHER }), ME, participants, day())).toBe('Bíður Árni')
    expect(itemStatusLabel(item({ status: 'waiting', waiting_on: SVC }), ME, participants, day())).toBe('Svarað, bíður Claude')
  })
  it('a snoozed open item reads Frestað til the day', () => {
    expect(itemStatusLabel(item({ status: 'waiting', waiting_on: SVC }), ME, participants, SNOOZED)).toBe('Frestað til 14. des.')
  })
  it('a closed item with a snooze entry reads Lokið', () => {
    expect(itemStatusLabel(item({ status: 'done' }), ME, participants, SNOOZED)).toBe('Lokið')
  })
  it('other statuses', () => {
    expect(itemStatusLabel(item({ status: 'ready' }), ME, participants, day())).toBe('Tilbúið til byggingar')
    expect(itemStatusLabel(item({ status: 'building' }), ME, participants, day())).toBe('Í byggingu')
    expect(itemStatusLabel(item({ status: 'parked' }), ME, participants, day())).toBe('Í bið')
    expect(itemStatusLabel(item({ status: 'done' }), ME, participants, day())).toBe('Lokið')
    expect(itemStatusLabel(item({ status: 'dropped' }), ME, participants, day())).toBe('Hætt við')
  })
})

describe('isOpen and isOnBoard', () => {
  const now = Date.parse('2026-11-04T12:00:00Z')
  const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString()
  it('isOpen is false for done and dropped only', () => {
    expect(isOpen(item({ status: 'done' }))).toBe(false)
    expect(isOpen(item({ status: 'dropped' }))).toBe(false)
    expect(isOpen(item({ status: 'parked' }))).toBe(true)
  })
  it('a closed item lingers CLOSED_LINGER_DAYS days', () => {
    expect(CLOSED_LINGER_DAYS).toBe(3)
    expect(isOnBoard(item({ status: 'done', closed_at: daysAgo(2) }), now)).toBe(true)
    expect(isOnBoard(item({ status: 'dropped', closed_at: daysAgo(3) }), now)).toBe(true)
    expect(isOnBoard(item({ status: 'done', closed_at: daysAgo(3.01) }), now)).toBe(false)
    expect(isOnBoard(item({ status: 'done', closed_at: null }), now)).toBe(false)
    expect(isOnBoard(item({ status: 'parked', closed_at: null }), now)).toBe(true)
  })
  it('a closed item has no bucket and a parked wire', () => {
    expect(countBucket(item({ status: 'done', closed_at: daysAgo(1) }), day({ mine: new Set(['i1']) }))).toBe(null)
    expect(countBucket(item({ status: 'done', closed_at: daysAgo(1), waiting_on: ME }), SNOOZED)).toBe(null)
    expect(wireMode(item({ status: 'done' }), 'stone')).toBe('parked')
    expect(wireMode(item({ status: 'dropped' }), 'stone')).toBe('parked')
  })
})

describe('countsFor', () => {
  it('counts one mine item and one snoozed item', () => {
    const items = [item({ id: 'i1', status: 'ready' }), item({ id: 'i2', status: 'waiting', waiting_on: SVC })]
    const d = day({ mine: new Set(['i1']), snoozed: new Map([['i2', { until: '2026-12-14', reason: null }]]) })
    expect(countsFor(items, d, new Set())).toEqual({ new: 0, mine: 1, others: 0, build: 0, parked: 1, unread: 0 })
  })
  it('counts by status when nothing is mine or snoozed', () => {
    const items = [
      item({ id: 'i1', status: 'ready' }),
      item({ id: 'i2', status: 'new' }),
      item({ id: 'i3', status: 'waiting', waiting_on: OTHER }),
      item({ id: 'i4', status: 'building' }),
      item({ id: 'i5', status: 'parked' }),
      item({ id: 'i6', status: 'done' }),
    ]
    expect(countsFor(items, day(), new Set())).toEqual({ new: 1, mine: 0, others: 1, build: 2, parked: 1, unread: 0 })
  })
  it('counts unread beside the exclusive buckets, on board items only', () => {
    const items = [item({ id: 'i1', status: 'new' }), item({ id: 'i2', status: 'waiting', waiting_on: ME }), item({ id: 'i3', status: 'done' })]
    const c = countsFor(items, day({ mine: new Set(['i2']) }), new Set(['i1', 'i2', 'i3']))
    expect(c.unread).toBe(2)
    expect(c.new).toBe(1)
    expect(c.mine).toBe(1)
  })
})

describe('countBucket', () => {
  it('a closed item has no bucket, mine or snoozed', () => {
    const d = day({ mine: new Set(['i1']), snoozed: new Map([['i1', { until: '2026-12-14', reason: null }]]) })
    expect(countBucket(item({ status: 'done' }), d)).toBeNull()
    expect(countBucket(item({ status: 'dropped', waiting_on: ME }), d)).toBeNull()
  })
  it('an item in mine is mine for every open status except parked', () => {
    const d = day({ mine: new Set(['i1']) })
    for (const status of ['new', 'waiting', 'ready', 'building'] as const) {
      expect(countBucket(item({ status, waiting_on: OTHER }), d), status).toBe('mine')
    }
    const parkedAndMine = day({ mine: new Set(['i1']) })
    expect(countBucket(item({ status: 'parked' }), parkedAndMine)).toBe('parked')
    expect(itemTone(item({ status: 'parked' }), ME, participants, parkedAndMine)).toBe('stone')
  })
  it('a snoozed item is parked', () => {
    for (const status of ['new', 'waiting', 'ready', 'building'] as const) {
      expect(countBucket(item({ status, waiting_on: SVC }), SNOOZED), status).toBe('parked')
    }
  })
  it('otherwise by status', () => {
    expect(countBucket(item({ status: 'new' }), day())).toBe('new')
    expect(countBucket(item({ status: 'waiting', waiting_on: OTHER }), day())).toBe('others')
    expect(countBucket(item({ status: 'waiting', waiting_on: SVC }), day())).toBe('others')
    expect(countBucket(item({ status: 'waiting', waiting_on: ME }), day())).toBe('others')
    expect(countBucket(item({ status: 'ready' }), day())).toBe('build')
    expect(countBucket(item({ status: 'building' }), day())).toBe('build')
    expect(countBucket(item({ status: 'parked' }), day())).toBe('parked')
  })
})

describe('BUCKET_TONE', () => {
  it('maps every counter bucket to its pill tone', () => {
    expect(BUCKET_TONE).toEqual({ new: 'gold', mine: 'coral', others: 'lilac', build: 'teal', parked: 'stone', unread: 'gold' })
  })
})

describe('wireMode', () => {
  it('pulse for items waiting on someone or new', () => {
    expect(wireMode(item({ status: 'new' }), 'gold')).toBe('pulse')
    expect(wireMode(item({ status: 'waiting', waiting_on: ME }), 'coral')).toBe('pulse')
    expect(wireMode(item({ status: 'waiting', waiting_on: OTHER }), 'lilac')).toBe('pulse')
  })
  it('calm for teal, parked for parked items', () => {
    expect(wireMode(item({ status: 'building' }), 'teal')).toBe('calm')
    expect(wireMode(item({ status: 'parked' }), 'stone')).toBe('parked')
  })
  it('tone stone on an open waiting item is parked', () => {
    expect(wireMode(item({ status: 'waiting', waiting_on: SVC }), 'stone')).toBe('parked')
  })
})

describe('itemStatusLabel without someone to wait on', () => {
  it('reads Bíður ákvörðunar', () => {
    expect(itemStatusLabel(item({ status: 'waiting', waiting_on: null }), ME, participants, day())).toBe('Bíður ákvörðunar')
  })
})

describe('an asked card', () => {
  const waitingOther = () => item({ status: 'waiting', waiting_on: OTHER })
  it('an asked card is gold and reads Bíður Claude, spurt í handtaki', () => {
    const d = day({ asked: new Set(['i1']) })
    expect(itemTone(waitingOther(), ME, participants, d)).toBe('gold')
    expect(itemStatusLabel(waitingOther(), ME, participants, d)).toBe('Bíður Claude, spurt í handtaki')
  })
  it("the viewer's own line wins over asked", () => {
    const d = day({ asked: new Set(['i1']), mine: new Set(['i1']) })
    expect(itemTone(waitingOther(), ME, participants, d)).toBe('coral')
    expect(itemStatusLabel(waitingOther(), ME, participants, d)).toBe('Bíður Árni')
  })
  it('a snoozed card stays stone and reads Frestað', () => {
    const d = day({ asked: new Set(['i1']), snoozed: SNOOZED.snoozed })
    expect(itemTone(waitingOther(), ME, participants, d)).toBe('stone')
    expect(itemStatusLabel(waitingOther(), ME, participants, d)).toMatch(/^Frestað til/)
  })
  it('countBucket does not change', () => {
    expect(countBucket(waitingOther(), day({ asked: new Set(['i1']) }))).toBe('others')
  })
})

describe('a card that waits on an outsider', () => {
  const WAIT = day({ snoozed: new Map([['i1', { until: '2026-12-21', reason: null, waitsFor: 'Karen hjá Brynju' }]]) })
  const OPEN = ['new', 'waiting', 'ready', 'building'] as const
  it('is lilac, counts as others and reads who and when', () => {
    for (const status of OPEN) {
      const it1 = item({ status, waiting_on: ME })
      expect(itemTone(it1, ME, participants, WAIT), status).toBe('lilac')
      expect(countBucket(it1, WAIT), status).toBe('others')
      expect(itemStatusLabel(it1, ME, participants, WAIT), status).toBe('Bíður: Karen hjá Brynju, gá aftur 21. des.')
    }
  })
  it('stays lilac and in others even when it is mine', () => {
    const d = day({ mine: new Set(['i1']), snoozed: WAIT.snoozed })
    expect(itemTone(item({ status: 'building' }), ME, participants, d)).toBe('lilac')
    expect(countBucket(item({ status: 'building' }), d)).toBe('others')
  })
  it('a plain snooze is stone, parked and reads Frestað til', () => {
    for (const status of OPEN) {
      const it1 = item({ status, waiting_on: ME })
      expect(itemTone(it1, ME, participants, SNOOZED), status).toBe('stone')
      expect(countBucket(it1, SNOOZED), status).toBe('parked')
      expect(itemStatusLabel(it1, ME, participants, SNOOZED), status).toBe('Frestað til 14. des.')
    }
  })
  it('a parked card with a stale snooze entry stays stone', () => {
    const it1 = item({ status: 'parked' })
    expect(itemTone(it1, ME, participants, WAIT)).toBe('stone')
    expect(countBucket(it1, WAIT)).toBe('parked')
  })
})
