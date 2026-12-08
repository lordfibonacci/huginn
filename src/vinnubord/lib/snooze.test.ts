import { describe, it, expect } from 'vitest'
import { addDays, dayOf, isBack, isSnoozed, itemSnooze, readerSnooze, snoozeChoices, snoozeDay } from './snooze'
import type { Action, Item, Question } from './types'

const ME = 'u-me'
const OTHER = 'u-other'
const T = '2026-12-07'

function item(over: Partial<Item> = {}): Item {
  return {
    id: 'i1', created_at: null, project_id: 'pr', module_id: null, title: 'T', summary: null, body: null,
    status: 'waiting', waiting_on: ME, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null, next_step: null,
    next_prompt: null, created_by: OTHER, updated_by: null, updated_at: '2026-01-01T00:00:00Z', closed_at: null,
    snoozed_until: null, snooze_reason: null, waits_for: null, ...over,
  }
}

let n = 0
function action(over: Partial<Action> = {}): Action {
  n += 1
  return {
    id: `a${n}`, created_at: null, project_id: 'pr', item_id: 'i1', body: 'x', owner: ME, created_by: null, payload: null,
    done_at: null, done_by: null, updated_at: null, updated_by: null, cancelled: false, cancel_reason: null,
    title: null, advice: null, kind: 'check', answer: null, answer_text: null, snoozed_until: null, snooze_reason: null,
    handled_at: null, handled_by: null, reopened_at: null, ...over,
  }
}

function question(over: Partial<Question> = {}): Question {
  n += 1
  return {
    id: `q${n}`, created_at: null, project_id: 'pr', item_id: 'i1', body: 'Q?', asked_by: OTHER, asked_to: null,
    answer: null, answered_by: null, answered_at: null, ...over,
  }
}

describe('day helpers', () => {
  it('dayOf is the UTC day', () => {
    expect(dayOf(Date.parse('2026-12-07T23:59:59Z'))).toBe('2026-12-07')
    expect(dayOf(Date.parse('2026-12-08T00:00:00Z'))).toBe('2026-12-08')
  })
  it('a day that has come is not snoozed', () => {
    expect(isSnoozed('2026-12-08', '2026-12-07')).toBe(true)
    expect(isSnoozed('2026-12-07', '2026-12-07')).toBe(false)
    expect(isSnoozed('2026-12-01', '2026-12-07')).toBe(false)
    expect(isSnoozed(null, '2026-12-07')).toBe(false)
  })
  it('isBack covers the day itself and two days after', () => {
    expect(isBack('2026-12-07', '2026-12-07')).toBe(true)
    expect(isBack('2026-12-05', '2026-12-07')).toBe(true)
    expect(isBack('2026-12-04', '2026-12-07')).toBe(false)
    expect(isBack('2026-12-08', '2026-12-07')).toBe(false)
    expect(isBack(null, '2026-12-07')).toBe(false)
  })
  it('snoozeDay is day and short Icelandic month', () => {
    expect(snoozeDay('2026-12-14')).toBe('14. des.')
    expect(snoozeDay('2027-01-07')).toBe('7. jan.')
    expect(snoozeDay('2027-03-01')).toBe('1. mars')
  })
})

describe('itemSnooze', () => {
  const two = () => [
    action({ snoozed_until: '2026-12-14', snooze_reason: 'Bíður RV' }),
    action({ snoozed_until: '2026-12-10', snooze_reason: null }),
  ]
  it('own snooze wins whatever the actions are', () => {
    const it1 = item({ snoozed_until: '2026-12-20', snooze_reason: 'r' })
    expect(itemSnooze(it1, [action()], [], T)).toEqual({ until: '2026-12-20', reason: 'r' })
  })
  it('an own snooze that has come is none', () => {
    expect(itemSnooze(item({ snoozed_until: '2026-12-07' }), [], [], T)).toBeNull()
  })
  it('every open action of the waiter snoozed gives the earliest', () => {
    expect(itemSnooze(item(), two(), [], T)).toEqual({ until: '2026-12-10', reason: null })
  })
  it('an active action of another person breaks it', () => {
    expect(itemSnooze(item(), [...two(), action({ owner: OTHER })], [], T)).toBeNull()
  })
  it('an unanswered question breaks it', () => {
    expect(itemSnooze(item(), two(), [question()], T)).toBeNull()
  })
  it('the waiter owning nothing open gives none', () => {
    const a = action({ owner: OTHER, snoozed_until: '2026-12-14' })
    expect(itemSnooze(item(), [a], [], T)).toBeNull()
  })
  it('a done action is ignored', () => {
    const a = action({ snoozed_until: '2026-12-14', snooze_reason: 'r' })
    const d = action({ done_at: '2026-12-01T00:00:00Z' })
    expect(itemSnooze(item(), [a, d], [], T)).toEqual({ until: '2026-12-14', reason: 'r' })
  })
  it('status building gives none', () => {
    expect(itemSnooze(item({ status: 'building' }), two(), [], T)).toBeNull()
  })
})

describe('snoozeChoices', () => {
  it('offers five days in order', () => {
    expect(snoozeChoices('2026-12-07')).toEqual([
      { key: 'tomorrow', until: '2026-12-08' },
      { key: 'days3', until: '2026-12-10' },
      { key: 'week', until: '2026-12-14' },
      { key: 'days10', until: '2026-12-17' },
      { key: 'month', until: '2027-01-07' },
    ])
  })
  it('the month choice clamps to the last day', () => {
    expect(snoozeChoices('2027-01-31').find((c) => c.key === 'month')?.until).toBe('2027-02-28')
  })
  it('the day choices roll over a year end', () => {
    expect(snoozeChoices('2026-12-29').map((c) => c.until)).toEqual(['2026-12-30', '2027-01-01', '2027-01-05', '2027-01-08', '2027-01-29'])
  })
  it('addDays rolls over a year end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('readerSnooze', () => {
  const later = '2026-12-14'
  const card = '2026-12-20'
  it('the card snooze wins when both are snoozed', () => {
    const a = action({ snoozed_until: later, snooze_reason: 'handtak' })
    const i = item({ snoozed_until: card, snooze_reason: 'spjald' })
    expect(readerSnooze(a, i, T)).toEqual({ on: 'item', until: card, reason: 'spjald' })
  })
  it('the card snooze shows for an action that is not snoozed', () => {
    expect(readerSnooze(action(), item({ snoozed_until: card }), T)).toEqual({ on: 'item', until: card, reason: null })
  })
  it('the action snooze shows when the card snooze is not active', () => {
    const a = action({ snoozed_until: later, snooze_reason: 'handtak' })
    expect(readerSnooze(a, item({ snoozed_until: T }), T)).toEqual({ on: 'action', until: later, reason: 'handtak' })
  })
  it('null when neither is active or the action is closed', () => {
    expect(readerSnooze(action({ snoozed_until: T }), item(), T)).toBeNull()
    expect(readerSnooze(action({ done_at: '2026-12-07T10:00:00Z', snoozed_until: later }), item({ snoozed_until: card }), T)).toBeNull()
    expect(readerSnooze(action({ cancelled: true }), item({ snoozed_until: card }), T)).toBeNull()
  })
})

describe('a card that waits on an outsider', () => {
  const named = () => item({ snoozed_until: '2026-12-20', snooze_reason: 'Tilboð sent', waits_for: 'Karen hjá Brynju' })
  it('a snoozed card with a name carries it', () => {
    expect(itemSnooze(named(), [], [], T)).toEqual({ until: '2026-12-20', reason: 'Tilboð sent', waitsFor: 'Karen hjá Brynju' })
  })
  it('a plain snooze has no waitsFor key', () => {
    for (const waits_for of [null, '   ']) {
      const r = itemSnooze(item({ snoozed_until: '2026-12-20', snooze_reason: 'Tilboð sent', waits_for }), [], [], T)
      expect(r).toEqual({ until: '2026-12-20', reason: 'Tilboð sent' })
      expect(r && 'waitsFor' in r).toBe(false)
    }
  })
  it('a wait whose day has come is no snooze', () => {
    expect(itemSnooze(item({ snoozed_until: '2026-12-07', waits_for: 'Karen hjá Brynju' }), [], [], T)).toBeNull()
  })
  it('the computed snooze never carries a name', () => {
    const r = itemSnooze(item({ snoozed_until: null, waits_for: 'Gamalt nafn' }), [action({ snoozed_until: '2026-12-14' })], [], T)
    expect(r?.until).toBe('2026-12-14')
    expect(r && 'waitsFor' in r).toBe(false)
  })
  it('readerSnooze passes the name of the card through', () => {
    const r = readerSnooze(action(), named(), T)
    expect(r?.on).toBe('item')
    expect(r?.waitsFor).toBe('Karen hjá Brynju')
  })
})
