import { describe, it, expect } from 'vitest'
import type { Action, Comment, Item, Question } from './types'
import type { MineLine } from './mine'
import { DEFAULT_MINE_PREFS, mineCounts, mineKey, mineShown, parseMinePrefs, serializeMinePrefs, waitedOn } from './mineView'

const item = (id: string, over: Partial<Item> = {}) => ({ id, title: `Verk ${id}`, snoozed_until: null, waits_for: null, ...over }) as Item
const act = (id: string, at: string | null, reply: string | null = null): MineLine => ({
  kind: 'action', item: item('i1'), action: { id } as Action, at,
  reply: reply ? ({ id: `r-${id}`, created_at: reply } as Comment) : null,
})
const que = (id: string, at: string | null): MineLine => ({ kind: 'question', item: item('i1'), question: { id } as Question, at })
const ask = (id: string, at: string | null): MineLine => ({ kind: 'ask', item: item('i1'), action: { id } as Action, asks: [], at })
const card = (id: string, at: string | null): MineLine => ({ kind: 'item', item: item(id), at })
const ids = (lines: MineLine[]) => lines.map((l) => (l.kind === 'item' ? l.item.id : l.kind === 'question' ? l.question.id : l.action.id))

const R1 = act('r1', '2026-11-01T10:00:00+00:00', '2026-12-07T10:09:00+00:00')
const R2 = act('r2', '2026-12-06T10:00:00+00:00', '2026-12-07T10:05:00+00:00')
const A = act('a1', '2026-12-01T10:00:00+00:00')
const Q = que('q1', '2026-12-02T10:00:00+00:00')
const B = act('a2', '2026-12-03T10:00:00+00:00')
const K = ask('k1', '2026-12-04T10:00:00+00:00')
const C1 = card('c1', '2026-12-05T10:00:00+00:00')
const N = act('a9', null)
// The order mineNow gives: answered first, the newest answer first, then oldest first, no stamp last.
const LINES = [R1, R2, A, Q, B, K, C1, N]

describe('mine prefs', () => {
  it('the key is per project', () => {
    expect(mineKey('p1')).toBe('hg.mine.p1')
  })
  it('nothing stored gives the defaults', () => {
    const p = parseMinePrefs(null)
    expect(p).toEqual({ filter: 'all', sort: 'oldest', open: true })
    expect(p).not.toBe(DEFAULT_MINE_PREFS)
  })
  it('a stored choice comes back', () => {
    const p = { filter: 'cards', sort: 'newest', open: false } as const
    expect(parseMinePrefs(serializeMinePrefs(p))).toEqual(p)
  })
  it('parseMinePrefs falls back field by field', () => {
    expect(parseMinePrefs('{"filter":"modules","sort":"newest","open":"no"}')).toEqual({ filter: 'all', sort: 'newest', open: true })
    for (const raw of ['not json', 'null', '[]', '7']) expect(parseMinePrefs(raw)).toEqual(DEFAULT_MINE_PREFS)
  })
})

describe('mineCounts', () => {
  it('counts per filter', () => {
    expect(mineCounts(LINES)).toEqual({ all: 8, actions: 7, cards: 1 })
    expect(mineCounts([])).toEqual({ all: 0, actions: 0, cards: 0 })
  })
})

describe('mineShown', () => {
  it('oldest first is the order it was given', () => {
    expect(ids(mineShown(LINES, 'all', 'oldest'))).toEqual(['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'c1', 'a9'])
  })
  it('Handtök keeps action, ask and question lines', () => {
    expect(ids(mineShown(LINES, 'actions', 'oldest'))).toEqual(['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'a9'])
  })
  it('Spjöld keeps card lines', () => {
    expect(ids(mineShown(LINES, 'cards', 'oldest'))).toEqual(['c1'])
    expect(ids(mineShown(LINES, 'cards', 'newest'))).toEqual(['c1'])
  })
  it('newest first turns the rest, a line without a stamp stays last', () => {
    expect(ids(mineShown(LINES, 'all', 'newest'))).toEqual(['r1', 'r2', 'c1', 'k1', 'a2', 'q1', 'a1', 'a9'])
  })
  it('answered lines stay first in both sorts', () => {
    expect(ids(mineShown(LINES, 'actions', 'newest'))).toEqual(['r1', 'r2', 'k1', 'a2', 'q1', 'a1', 'a9'])
  })
  it('lines with the same stamp keep the order given', () => {
    const lines = [act('b1', '2026-12-01T10:00:00+00:00'), act('b2', '2026-12-01T10:00:00+00:00')]
    expect(ids(mineShown(lines, 'all', 'newest'))).toEqual(['b1', 'b2'])
  })
  it('a filter can leave nothing while the counts still tell', () => {
    expect(mineShown([A, Q], 'cards', 'oldest')).toEqual([])
    expect(mineCounts([A, Q]).all).toBe(2)
  })
  it('the lines given are left as they were', () => {
    mineShown(LINES, 'all', 'newest')
    expect(ids(LINES)).toEqual(['r1', 'r2', 'a1', 'q1', 'a2', 'k1', 'c1', 'a9'])
  })
})

describe('waitedOn', () => {
  it('a card back from an outside wait names who and the day', () => {
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-04', waits_for: 'Karen hjá Brynju' }), '2026-12-07')).toEqual({ who: 'Karen hjá Brynju', day: '4. des' })
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-07', waits_for: 'Karen hjá Brynju' }), '2026-12-07')).toEqual({ who: 'Karen hjá Brynju', day: '7. des' })
  })
  it('waitedOn drops the period of the day', () => {
    expect(waitedOn(item('i1', { snoozed_until: '2026-03-03', waits_for: 'Karen' }), '2026-03-05')).toEqual({ who: 'Karen', day: '3. mars' })
  })
  it('the name is trimmed', () => {
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-04', waits_for: '  Karen  ' }), '2026-12-07')?.who).toBe('Karen')
  })
  it('every other card is null', () => {
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-20', waits_for: 'Karen' }), '2026-12-07')).toBeNull()
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-04', waits_for: null }), '2026-12-07')).toBeNull()
    expect(waitedOn(item('i1', { snoozed_until: '2026-12-04', waits_for: '   ' }), '2026-12-07')).toBeNull()
    expect(waitedOn(item('i1', { snoozed_until: null, waits_for: 'Karen' }), '2026-12-07')).toBeNull()
  })
})
