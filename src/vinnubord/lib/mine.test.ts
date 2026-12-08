import { describe, it, expect } from 'vitest'
import { boardToday, itemAsked, mineAsked, mineDone, mineNow, mineSnoozed, NO_TODAY, type MineBoard } from './mine'
import { threadsByAction } from './thread'
import type { Action, Comment, Item, Participant, Question } from './types'

const ME = 'u-me'
const OTHER = 'u-other'
const C = 'u-c'
const T = '2026-12-07'

function item(over: Partial<Item> = {}): Item {
  return {
    id: 'i1', created_at: '2026-12-01', project_id: 'pr', module_id: null, title: 'T', summary: null, body: null,
    status: 'new', waiting_on: null, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null, next_step: null,
    next_prompt: null, created_by: OTHER, updated_by: null, updated_at: '2026-01-01T00:00:00Z', closed_at: null,
    snoozed_until: null, snooze_reason: null, waits_for: null, ...over,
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

const PEOPLE = [
  { user_id: C, is_service: true },
  { user_id: ME, is_service: false },
  { user_id: OTHER, is_service: false },
] as Participant[]

function board(items: Item[], actions: Action[] = [], questions: Question[] = [], comments: Comment[] = []): MineBoard {
  return { items, actions, questions, comments, participants: PEOPLE }
}

function ask(actionId: string, by: string, minute: string, extra: Partial<Comment> = {}): Comment {
  return {
    id: `c-${actionId}-${minute}`, created_at: `2026-12-07T10:${minute}:00+00:00`, project_id: 'pr', item_id: 'i1',
    module_id: null, body: 'Er þetta rétt?', user_id: by, action_id: actionId, asks: true, reply_to: null, ...extra,
  }
}

function reply(actionId: string, minute: string, extra: Partial<Comment> = {}): Comment {
  return ask(actionId, C, minute, { asks: false, body: 'Já.', ...extra })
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
    const lines = mineNow(board([item({ status: 'waiting', waiting_on: ME, updated_at: '2026-12-03T09:00:00Z' })]), ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('item')
    expect(lines[0].at).toBe('2026-12-03T09:00:00Z')
  })
  it('a card line falls back to created_at when updated_at is empty', () => {
    const lines = mineNow(board([item({ status: 'waiting', waiting_on: ME, updated_at: '' })]), ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].at).toBe('2026-12-01')
  })
  it('a card line sorts by its last move', () => {
    const kinds = (updated_at: string) =>
      mineNow(
        board(
          [
            item({ id: 'i1', status: 'waiting', waiting_on: ME, created_at: '2026-11-01', updated_at }),
            item({ id: 'i2' }),
          ],
          [action({ id: 'a1', item_id: 'i2', created_at: '2026-12-02' })],
        ),
        ME,
        T,
      ).map((l) => l.kind)
    expect(kinds('2026-12-05T10:00:00Z')).toEqual(['action', 'item'])
    expect(kinds('2026-11-20T10:00:00Z')).toEqual(['item', 'action'])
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
    expect(NO_TODAY.asked.size).toBe(0)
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

describe('the thread in the mine list', () => {
  const waitingMe = (over: Partial<Item> = {}) => item({ status: 'waiting', waiting_on: ME, ...over })
  const asked = (over: Partial<Item> = {}, acts: Action[] = [action()]) =>
    board([waitingMe(over)], acts, [], [ask('a1', ME, '01')])

  it('an action that waits on Claude is not a line of its owner, and the card gets no card line', () => {
    expect(mineNow(asked(), ME, T)).toEqual([])
  })
  it('it is an ask line for the service user', () => {
    const lines = mineNow(asked(), C, T)
    expect(lines).toHaveLength(1)
    const l = lines[0]
    expect(l.kind).toBe('ask')
    if (l.kind !== 'ask') throw new Error('kind')
    expect(l.action.id).toBe('a1')
    expect(l.asks).toHaveLength(1)
    expect(l.at).toBe('2026-12-07T10:01:00+00:00')
  })
  it('an ask line survives a card snooze and Í bið', () => {
    for (const over of [{ snoozed_until: '2026-12-20' }, { status: 'parked' as const }]) {
      const b = asked(over)
      expect(mineNow(b, C, T).map((l) => l.kind)).toEqual(['ask'])
      expect(mineNow(b, ME, T)).toEqual([])
    }
    expect(mineNow(asked({ status: 'done' }), C, T)).toEqual([])
  })
  it("an ask line survives the action's own snooze", () => {
    const b = asked({}, [action({ snoozed_until: '2026-12-20' })])
    expect(mineNow(b, C, T).map((l) => l.kind)).toEqual(['ask'])
  })
  it("the service user's own asked action is one ask line, not two lines", () => {
    const b = board([waitingMe({ waiting_on: C })], [action({ owner: C })], [], [ask('a1', ME, '01')])
    const lines = mineNow(b, C, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('ask')
  })
  it('a card that waits on Claude with nothing of his and an ask on it has no card line besides the ask line', () => {
    const b = board([waitingMe({ waiting_on: C })], [action()], [], [ask('a1', ME, '01')])
    const lines = mineNow(b, C, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('ask')
  })
  it('another open action of the owner stays a line', () => {
    const b = board([waitingMe()], [action({ id: 'a1' }), action({ id: 'a2' })], [], [ask('a1', ME, '01')])
    const lines = mineNow(b, ME, T)
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('action')
    expect(lines[0].kind === 'action' && lines[0].action.id).toBe('a2')
  })
  it('an answered action is back, first, and carries the reply', () => {
    const r = reply('a2', '05')
    const b = board(
      [item()],
      [action({ id: 'a1', created_at: '2026-12-01' }), action({ id: 'a2', created_at: '2026-12-02' })],
      [],
      [ask('a2', ME, '01'), r],
    )
    const lines = mineNow(b, ME, T)
    expect(lines.map((l) => (l.kind === 'action' ? l.action.id : ''))).toEqual(['a2', 'a1'])
    const [first, second] = lines
    expect(first.kind === 'action' && first.reply).toEqual(r)
    expect(second.kind === 'action' && second.reply).toBeNull()
  })
  it('two answered actions: the newest reply first', () => {
    const b = board(
      [item()],
      [action({ id: 'a1', created_at: '2026-12-01' }), action({ id: 'a2', created_at: '2026-12-02' })],
      [],
      [ask('a1', ME, '01'), ask('a2', ME, '01'), reply('a1', '05'), reply('a2', '09')],
    )
    expect(mineNow(b, ME, T).map((l) => (l.kind === 'action' ? l.action.id : ''))).toEqual(['a2', 'a1'])
  })
  it('mineSnoozed leaves out a snoozed action that waits on Claude', () => {
    const b = asked({}, [action({ snoozed_until: '2026-12-20' })])
    expect(mineSnoozed(b, ME, T)).toEqual([])
    expect(mineAsked(b, ME).map((x) => x.action.id)).toEqual(['a1'])
  })
  it("mineAsked lists the viewer's asked actions, oldest question first, on open cards only", () => {
    const b = board(
      [item({ id: 'i1' }), item({ id: 'i2' }), item({ id: 'i3', status: 'done' })],
      [
        action({ id: 'a1', item_id: 'i1' }),
        action({ id: 'a2', item_id: 'i2' }),
        action({ id: 'a3', item_id: 'i3' }),
        action({ id: 'a4', item_id: 'i1', owner: OTHER }),
      ],
      [],
      [ask('a1', ME, '09'), ask('a2', ME, '02'), ask('a3', ME, '01'), ask('a4', OTHER, '01')],
    )
    expect(mineAsked(b, ME).map((x) => x.action.id)).toEqual(['a2', 'a1'])
  })
  it('itemAsked: every active action of the owner waits on Claude', () => {
    const check = (b: MineBoard) => {
      const it = b.items[0]
      return itemAsked(it, b, threadsByAction(b.comments), C, T)
    }
    const a1 = action({ id: 'a1' })
    const a2 = action({ id: 'a2' })
    const c1 = [ask('a1', ME, '01')]
    expect(check(board([waitingMe()], [a1], [], c1))).toBe(true)
    expect(check(board([waitingMe()], [a1, action({ id: 'a2', snoozed_until: '2026-12-20' })], [], c1))).toBe(true)
    expect(check(board([waitingMe()], [a1, a2], [], c1))).toBe(false)
    expect(check(board([waitingMe()], [a1], [question()], c1))).toBe(false)
    expect(check(board([waitingMe({ waiting_on: C })], [a1], [], c1))).toBe(false)
    expect(check(board([item({ status: 'building' })], [a1], [], c1))).toBe(false)
  })
  it('itemAsked is false on a snoozed card', () => {
    const b = board(
      [waitingMe()],
      [action({ id: 'a1', snoozed_until: '2026-12-20' }), action({ id: 'a2', snoozed_until: '2026-12-21' })],
      [],
      [ask('a1', ME, '01')],
    )
    expect(itemAsked(b.items[0], b, threadsByAction(b.comments), C, T)).toBe(false)
  })
  it('boardToday.asked holds the asked cards', () => {
    expect([...boardToday(asked(), OTHER, T).asked]).toEqual(['i1'])
    expect(NO_TODAY.asked.size).toBe(0)
  })
})
