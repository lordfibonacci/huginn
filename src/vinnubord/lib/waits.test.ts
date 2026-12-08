import { describe, expect, it } from 'vitest'
import type { Event } from './types'
import { pastWaits, waitDays } from './waits'

const ITEM = 'i1'
const TODAY = '2026-12-20'
const K = 'Karen hjá Brynju'
const J = 'Jón hjá RV'

function ev(id: string, at: string | null, kind: string, data: Record<string, unknown> = {}, itemId = ITEM): Event {
  return { id, created_at: at, project_id: 'p', item_id: itemId, module_id: null, actor: 'u1', kind, data }
}
// An item.snoozed event: the day, and the name and the reason when there are any.
function S(id: string, at: string | null, until: string, who: string | null = null, reason: string | null = null): Event {
  return ev(id, at, 'item.snoozed', { until, ...(who ? { waits_for: who } : {}), ...(reason ? { reason } : {}) })
}
const W = (id: string, at: string) => ev(id, at, 'item.woken')
const card = (waits_for: string | null = null) => ({ id: ITEM, waits_for })
const span = (events: Event[], waitsFor: string | null = null, today = TODAY) =>
  pastWaits(events, card(waitsFor), today).map((w) => [w.who, w.from, w.to])

describe('pastWaits: when a wait ended', () => {
  it('a wait that ran to its day ended on that day', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), W('e2', '2026-12-06T09:00:00Z')]
    expect(pastWaits(events, card(), TODAY)).toEqual([{ id: 'e1', who: K, reason: 'Tilboð sent', from: '2026-11-27', to: '2026-12-04' }])
  })

  it('a wait taken up before its day ended on the day it was taken up', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T09:00:00Z')])).toEqual([[K, '2026-11-27', '2026-12-01']])
  })

  it('a wait set and taken up on one day began and ended on that day', () => {
    expect(span([S('e1', '2026-12-08T10:00:00Z', '2026-12-15', K), W('e2', '2026-12-08T15:00:00Z')])).toEqual([[K, '2026-12-08', '2026-12-08']])
  })

  it('a plain snooze before the day ends the wait and is no wait itself', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-12-02T09:00:00Z', '2026-12-30')])).toEqual([[K, '2026-11-27', '2026-12-02']])
  })

  it('a wait with no later event ended on its day, and never later than today', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K)])).toEqual([[K, '2026-11-27', '2026-12-04']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2027-01-15', K)])).toEqual([[K, '2026-11-27', '2026-12-20']])
  })

  it('a day before the start never ends a wait before it began', () => {
    expect(span([S('e1', '2026-12-08T10:00:00Z', '2026-12-01', K), W('e2', '2026-12-09T10:00:00Z')])).toEqual([[K, '2026-12-08', '2026-12-08']])
  })
})

describe('pastWaits: the wait the card still carries', () => {
  it('a running wait is not in the list', () => {
    expect(span([S('e1', '2026-12-10T10:00:00Z', '2026-12-28', K)], K)).toEqual([])
  })

  it('a card that is back still carries its wait', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K)], K)).toEqual([])
  })

  it('the wait joins the list when the card lets go of the name', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-20T08:00:00Z')])).toEqual([[K, '2026-11-27', '2026-12-04']])
  })

  it('earlier waits stay listed beside a running one', () => {
    const events = [S('e1', '2026-11-20T10:00:00Z', '2026-11-30', J), W('e2', '2026-11-25T10:00:00Z'), S('e3', '2026-12-10T10:00:00Z', '2026-12-28', K)]
    expect(span(events, K)).toEqual([[J, '2026-11-20', '2026-11-25']])
  })

  it('a new name on the card does not hide an ended wait', () => {
    // The item row is ahead of the events: the new item.snoozed has not arrived yet.
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', J), W('e2', '2026-12-01T10:00:00Z')], K)).toEqual([[J, '2026-11-27', '2026-12-01']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', J)], K)).toEqual([[J, '2026-11-27', '2026-12-04']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T10:00:00Z')], K)).toEqual([[K, '2026-11-27', '2026-12-01']])
  })
})

describe('pastWaits: one wait or two', () => {
  it('the same name again before the earlier wait ended is one wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), S('e2', '2026-12-02T10:00:00Z', '2026-12-11', K), W('e3', '2026-12-15T10:00:00Z')]
    expect(pastWaits(events, card(), TODAY)).toEqual([{ id: 'e1', who: K, reason: 'Tilboð sent', from: '2026-11-27', to: '2026-12-11' }])
  })

  it('the later reason of one wait wins', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), S('e2', '2026-12-02T10:00:00Z', '2026-12-11', K, 'Ítrekað'), W('e3', '2026-12-15T10:00:00Z')]
    expect(pastWaits(events, card(), TODAY)[0].reason).toBe('Ítrekað')
  })

  it('the same name on the day of the earlier wait is a new wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-12-04T08:00:00Z', '2026-12-11', K), W('e3', '2026-12-15T10:00:00Z')]
    expect(span(events)).toEqual([[K, '2026-12-04', '2026-12-11'], [K, '2026-11-27', '2026-12-04']])
  })

  it('the same name after the card was taken up is a new wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-11-28T10:00:00Z'), S('e3', '2026-11-29T08:00:00Z', '2026-12-06', K), W('e4', '2026-12-10T10:00:00Z')]
    expect(span(events)).toEqual([[K, '2026-11-29', '2026-12-06'], [K, '2026-11-27', '2026-11-28']])
  })

  it('another name is a new wait and ends the earlier one', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-11-30T08:00:00Z', '2026-12-10', J), W('e3', '2026-12-12T10:00:00Z')]
    expect(span(events)).toEqual([[J, '2026-11-30', '2026-12-10'], [K, '2026-11-27', '2026-11-30']])
  })
})

describe('pastWaits: what it reads', () => {
  it('reads only item.snoozed and item.woken of this card', () => {
    const events = [
      ev('a1', '2026-11-27T10:00:00Z', 'action.snoozed', { until: '2026-12-04', waits_for: K }),
      ev('x1', '2026-11-27T10:00:00Z', 'item.snoozed', { until: '2026-12-04', waits_for: K }, 'other'),
    ]
    expect(span(events)).toEqual([])
  })

  it('an event without a time, without a day or with a blank name is no wait', () => {
    expect(span([S('e1', null, '2026-12-04', K)])).toEqual([])
    expect(span([ev('e1', '2026-11-27T10:00:00Z', 'item.snoozed', { waits_for: K })])).toEqual([])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', '   ')])).toEqual([])
  })

  it('a snooze without a day still ends the earlier wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), ev('e2', '2026-11-29T10:00:00Z', 'item.snoozed', { waits_for: J })]
    expect(span(events)).toEqual([[K, '2026-11-27', '2026-11-29']])
  })

  it('the order of the input does not matter, the newest wait is first', () => {
    const e = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T09:00:00Z'), S('e3', '2026-12-02T10:00:00Z', '2026-12-09', J), W('e4', '2026-12-03T09:00:00Z')]
    expect(pastWaits([e[3], e[1], e[2], e[0]], card(), TODAY)).toEqual(pastWaits(e, card(), TODAY))
    expect(pastWaits(e, card(), TODAY).map((w) => w.id)).toEqual(['e3', 'e1'])
  })
})

describe('waitDays', () => {
  it('prints both days as snooze days', () => {
    expect(waitDays({ from: '2026-11-27', to: '2026-12-04' }, TODAY)).toEqual({ from: '27. nóv.', to: '4. des.' })
  })

  it('a wait that began and ended on one day has no second day', () => {
    expect(waitDays({ from: '2026-12-08', to: '2026-12-08' }, TODAY)).toEqual({ from: '8. des.', to: null })
  })

  it('names the year after the last day when the wait did not end this year', () => {
    expect(waitDays({ from: '2026-11-27', to: '2026-12-04' }, '2027-02-01')).toEqual({ from: '27. nóv.', to: '4. des. 2026' })
    expect(waitDays({ from: '2026-12-08', to: '2026-12-08' }, '2027-02-01')).toEqual({ from: '8. des. 2026', to: null })
    expect(waitDays({ from: '2026-12-27', to: '2027-01-04' }, '2027-02-01')).toEqual({ from: '27. des.', to: '4. jan.' })
  })
})
