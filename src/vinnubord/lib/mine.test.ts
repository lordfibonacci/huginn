import { describe, it, expect } from 'vitest'
import { boardToday, mineDone, mineNow, mineSnoozed, NO_TODAY, type MineBoard } from './mine'
import type { Action, Item, Question } from './types'

const ME = 'u-me'
const OTHER = 'u-other'
const T = '2026-12-07'

function item(over: Partial<Item> = {}): Item {
  return {
    id: 'i1', created_at: '2026-12-01', project_id: 'pr', module_id: null, title: 'T', summary: null, body: null,
    status: 'new', waiting_on: null, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null, next_step: null,
    next_prompt: null, created_by: OTHER, updated_by: null, updated_at: '2026-01-01T00:00:00Z', closed_at: null,
    snoozed_until: null, snooze_reason: null, ...over,
  }
}

function action(over: Partial<Action> = {}): Action {
  return {
    id: 'a1', created_at: '2026-12-02', project_id: 'pr', item_id: 'i1', body: 'x', owner: ME, created_by: null, payload: null,
    done_at: null, done_by: null, updated_at: null, updated_by: null, cancelled: false, cancel_reason: null,
    title: null, advice: null, kind: 'check', answer: null, answer_text: null, snoozed_until: null, snooze_reason: null,
    handled_at: null, handled_by: null, reopened_at: null, ...over,
  }
}

function question(over: Partial<Question> = {}): Question {
  return {
    id: 'q1', created_at: '2026-12-03', project_id: 'pr', item_id: 'i1', body: 'Q?', asked_by: OTHER, asked_to: ME,
    answer: null, answered_by: null, answered_at: null, ...over,
  }
}

function board(items: Item[], actions: Action[] = [], questions: Question[] = []): MineBoard {
  return { items, actions, questions }
}

describe('mineNow', () => {
  it('an open action of mine on an open card is a line', () => {
    const lines = mineNow(board([item()], [action()]), ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('action')
    expect(lines[0].at).toBe('2026-12-02')
  })
  it('a snoozed action is no line', () => {
    expect(mineNow(board([item()], [action({ snoozed_until: '2026-12-10' })]), ME, T)).toEqual([])
  })
  it('a done action is no line', () => {
    expect(mineNow(board([item()], [action({ done_at: '2026-12-05' })]), ME, T)).toEqual([])
  })
  it('an action of another owner is no line', () => {
    expect(mineNow(board([item()], [action({ owner: OTHER })]), ME, T)).toEqual([])
  })
  it('an action on a parked card is no line', () => {
    expect(mineNow(board([item({ status: 'parked' })], [action()]), ME, T)).toEqual([])
  })
  it('an action on a done card is no line', () => {
    expect(mineNow(board([item({ status: 'done' })], [action()]), ME, T)).toEqual([])
  })
  it('an action on a card snoozed by its own date is no line', () => {
    expect(mineNow(board([item({ snoozed_until: '2026-12-20' })], [action()]), ME, T)).toEqual([])
  })
  it('an open question to me is a line', () => {
    const lines = mineNow(board([item()], [], [question()]), ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('question')
    expect(lines[0].at).toBe('2026-12-03')
  })
  it('a question is no line when answered or on a parked card', () => {
    expect(mineNow(board([item()], [], [question({ answer: 'ok' })]), ME, T)).toEqual([])
    expect(mineNow(board([item({ status: 'parked' })], [], [question()]), ME, T)).toEqual([])
  })
  it('a card that waits on me with nothing of mine on it is one item line', () => {
    const lines = mineNow(board([item({ status: 'waiting', waiting_on: ME })]), ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('item')
    expect(lines[0].at).toBe('2026-12-01')
  })
  it('a card that waits on me where I own an open action is no item line', () => {
    const lines = mineNow(board([item({ status: 'waiting', waiting_on: ME })], [action()]), ME, T)
    expect(lines.map((l) => l.kind)).toEqual(['action'])
  })
  it('a card that waits on me where my only open action is snoozed is no line at all', () => {
    const b = board([item({ status: 'waiting', waiting_on: ME })], [action({ snoozed_until: '2026-12-10' })])
    expect(mineNow(b, ME, T)).toEqual([])
    expect(boardToday(b, ME, T).snoozed.has('i1')).toBe(true)
  })
  it("another person's active action keeps the card on the board", () => {
    const b = board(
      [item({ status: 'waiting', waiting_on: ME })],
      [action({ id: 'a1', snoozed_until: '2026-12-10' }), action({ id: 'a2', owner: OTHER })],
    )
    const mine = boardToday(b, ME, T)
    expect(mine.snoozed.has('i1')).toBe(false)
    expect(mine.mine.has('i1')).toBe(false)
    const theirs = boardToday(b, OTHER, T)
    expect(theirs.mine.has('i1')).toBe(true)
    expect(theirs.mineCount.get('i1')).toBe(1)
  })
  it('lines sort oldest first, null stamps last, then by id', () => {
    const lines = mineNow(
      board(
        [item()],
        [
          action({ id: 'a1', created_at: '2026-12-03' }),
          action({ id: 'a2', created_at: '2026-12-01' }),
          action({ id: 'a3', created_at: null }),
        ],
      ),
      ME,
      T,
    )
    expect(lines.map((l) => (l.kind === 'action' ? l.action.id : ''))).toEqual(['a2', 'a1', 'a3'])
    const ties = mineNow(
      board([item()], [action({ id: 'b2', created_at: '2026-12-01' }), action({ id: 'b1', created_at: '2026-12-01' })]),
      ME,
      T,
    )
    expect(ties.map((l) => (l.kind === 'action' ? l.action.id : ''))).toEqual(['b1', 'b2'])
  })
})

describe('boardToday', () => {
  it('mineCount counts action and question lines, not item lines', () => {
    const b = board(
      [item({ id: 'i1' }), item({ id: 'i2', status: 'waiting', waiting_on: ME })],
      [action({ id: 'a1', item_id: 'i1' }), action({ id: 'a2', item_id: 'i1' })],
    )
    const bt = boardToday(b, ME, T)
    expect(bt.mineCount.get('i1')).toBe(2)
    expect(bt.mine.has('i2')).toBe(true)
    expect(bt.mineCount.has('i2')).toBe(false)
  })
  it('a closed card is never in snoozed', () => {
    const b = board([item({ status: 'done', snoozed_until: '2099-01-01' })])
    expect(boardToday(b, ME, T).snoozed.size).toBe(0)
  })
  it('an id is never in both mine and snoozed', () => {
    const b = board(
      [
        item({ id: 'own', snoozed_until: '2026-12-20' }),
        item({ id: 'waits', status: 'waiting', waiting_on: ME }),
        item({ id: 'shared', status: 'waiting', waiting_on: ME }),
        item({ id: 'plain' }),
      ],
      [
        action({ id: 'a-own', item_id: 'own' }),
        action({ id: 'a-waits', item_id: 'waits', snoozed_until: '2026-12-10' }),
        action({ id: 'a-shared-me', item_id: 'shared', snoozed_until: '2026-12-10' }),
        action({ id: 'a-shared-other', item_id: 'shared', owner: OTHER }),
        action({ id: 'a-plain', item_id: 'plain' }),
      ],
      [question({ id: 'q-plain', item_id: 'plain' })],
    )
    for (const viewer of [ME, OTHER]) {
      const bt = boardToday(b, viewer, T)
      const both = [...bt.mine].filter((id) => bt.snoozed.has(id))
      expect(both, viewer).toEqual([])
    }
    expect(boardToday(b, ME, T).mine.has('plain')).toBe(true)
    expect(boardToday(b, ME, T).snoozed.has('waits')).toBe(true)
  })
  it('NO_TODAY is empty', () => {
    expect(NO_TODAY.today).toBe('')
    expect(NO_TODAY.mine.size).toBe(0)
    expect(NO_TODAY.mineCount.size).toBe(0)
    expect(NO_TODAY.snoozed.size).toBe(0)
  })
})

describe('mineSnoozed', () => {
  it('lists a snoozed action of mine with its day and reason', () => {
    const b = board([item()], [action({ snoozed_until: '2026-12-14', snooze_reason: 'bíð' })])
    const r = mineSnoozed(b, ME, T)
    expect(r).toHaveLength(1)
    expect(r[0].until).toBe('2026-12-14')
    expect(r[0].reason).toBe('bíð')
    expect(r[0].action.id).toBe('a1')
    expect(r[0].item.id).toBe('i1')
  })
  it('lists an unsnoozed action on a card snoozed by its own day, with the card reason', () => {
    const b = board([item({ snoozed_until: '2026-12-20', snooze_reason: 'frí' })], [action()])
    const r = mineSnoozed(b, ME, T)
    expect(r).toHaveLength(1)
    expect(r[0].until).toBe('2026-12-20')
    expect(r[0].reason).toBe('frí')
  })
  it('the later day wins when both are snoozed, with its reason', () => {
    const a = board(
      [item({ snoozed_until: '2026-12-20', snooze_reason: 'card' })],
      [action({ snoozed_until: '2026-12-14', snooze_reason: 'act' })],
    )
    expect(mineSnoozed(a, ME, T)[0]).toMatchObject({ until: '2026-12-20', reason: 'card' })
    const b = board(
      [item({ snoozed_until: '2026-12-10', snooze_reason: 'card' })],
      [action({ snoozed_until: '2026-12-14', snooze_reason: 'act' })],
    )
    expect(mineSnoozed(b, ME, T)[0]).toMatchObject({ until: '2026-12-14', reason: 'act' })
  })
  it('excludes parked, done and dropped cards', () => {
    for (const status of ['parked', 'done', 'dropped'] as const) {
      expect(mineSnoozed(board([item({ status })], [action({ snoozed_until: '2026-12-14' })]), ME, T)).toEqual([])
    }
  })
  it('excludes other owners, done actions and actions that are not snoozed', () => {
    expect(mineSnoozed(board([item()], [action({ owner: OTHER, snoozed_until: '2026-12-14' })]), ME, T)).toEqual([])
    expect(mineSnoozed(board([item()], [action({ done_at: '2026-12-05', snoozed_until: '2026-12-14' })]), ME, T)).toEqual([])
    expect(mineSnoozed(board([item()], [action()]), ME, T)).toEqual([])
  })
  it('sorts by until, then by action id', () => {
    const b = board(
      [item()],
      [
        action({ id: 'a3', snoozed_until: '2026-12-14' }),
        action({ id: 'a1', snoozed_until: '2026-12-20' }),
        action({ id: 'a2', snoozed_until: '2026-12-14' }),
      ],
    )
    expect(mineSnoozed(b, ME, T).map((r) => r.action.id)).toEqual(['a2', 'a3', 'a1'])
  })
})

describe('mineDone', () => {
  const now = Date.parse('2026-12-07T12:00:00Z')
  it('lists actions of mine closed within the window', () => {
    const r = mineDone(board([item()], [action({ done_at: '2026-12-05' })]), ME, now)
    expect(r.map((x) => x.action.id)).toEqual(['a1'])
    expect(r[0].item.id).toBe('i1')
  })
  it('excludes older, cancelled, open, other owner and orphan actions', () => {
    const b = board(
      [item()],
      [
        action({ id: 'old', done_at: '2026-11-29' }),
        action({ id: 'canc', done_at: '2026-12-05', cancelled: true }),
        action({ id: 'open' }),
        action({ id: 'other', owner: OTHER, done_at: '2026-12-05' }),
        action({ id: 'orphan', item_id: 'nope', done_at: '2026-12-05' }),
      ],
    )
    expect(mineDone(b, ME, now)).toEqual([])
  })
  it('sorts newest done_at first', () => {
    const b = board(
      [item()],
      [
        action({ id: 'a1', done_at: '2026-12-03' }),
        action({ id: 'a2', done_at: '2026-12-06T10:00:00Z' }),
        action({ id: 'a3', done_at: '2026-12-05' }),
      ],
    )
    expect(mineDone(b, ME, now).map((x) => x.action.id)).toEqual(['a2', 'a3', 'a1'])
  })
})
