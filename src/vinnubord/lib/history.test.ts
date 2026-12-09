import { describe, expect, it } from 'vitest'
import { actionParts } from './actions'
import { HISTORY_PAGE, commentLine, describeEvent, historyWindow, itemHistory, mergeItemEvents } from './history'
import type { Action, Comment, Event } from './types'

function ev(id: string, at: string | null, kind: string, data: Record<string, unknown> = {}, itemId = 'i1'): Event {
  return { id, created_at: at, project_id: 'p', item_id: itemId, module_id: null, actor: 'u1', kind, data }
}

function cm(id: string, at: string | null, body: string, itemId: string | null = 'i1'): Comment {
  return { id, created_at: at, project_id: 'p', item_id: itemId, module_id: null, body, user_id: 'u2', action_id: null, asks: false, reply_to: null }
}

describe('itemHistory', () => {
  it('merges events and comments of one item, newest first', () => {
    const events = [ev('e2', '2026-10-31T12:00:00Z', 'item.status'), ev('e1', '2026-10-31T10:00:00Z', 'item.created')]
    const comments = [cm('c1', '2026-10-31T11:00:00Z', 'hæ')]
    const out = itemHistory(events, comments, 'i1')
    expect(out.map((e) => e.id)).toEqual(['e2', 'c1', 'e1'])
    expect(out[1]).toMatchObject({ type: 'comment', actor: 'u2' })
    expect(out[0]).toMatchObject({ type: 'event', actor: 'u1' })
  })

  it('leaves out other items and comment.added events, the comment itself shows', () => {
    const events = [
      ev('e1', '2026-10-31T10:00:00Z', 'item.created'),
      ev('e2', '2026-10-31T11:00:00Z', 'comment.added'),
      ev('e3', '2026-10-31T11:00:00Z', 'item.created', {}, 'other'),
    ]
    const comments = [cm('c1', '2026-10-31T11:00:00Z', 'hæ'), cm('c2', '2026-10-31T11:00:00Z', 'x', 'other')]
    expect(itemHistory(events, comments, 'i1').map((e) => e.id)).toEqual(['c1', 'e1'])
  })

  it('mirrors the input order on equal times and puts missing times last', () => {
    const events = [ev('e1', '2026-10-31T10:00:00Z', 'a'), ev('e2', '2026-10-31T10:00:00Z', 'b'), ev('e0', null, 'c')]
    expect(itemHistory(events, [], 'i1').map((e) => e.id)).toEqual(['e2', 'e1', 'e0'])
  })

  it('within one millisecond the newer microsecond is first, after mergeItemEvents', () => {
    const merged = mergeItemEvents(
      [ev('a', '2026-10-31T10:00:00.1234+00:00', 'x'), ev('b', '2026-10-31T10:00:00.12341+00:00', 'y')],
      [],
      'i1',
    )
    expect(itemHistory(merged, [], 'i1').map((e) => e.id)).toEqual(['b', 'a'])
  })

  it('on equal times a comment shows above the event', () => {
    const at = '2026-10-31T10:00:00Z'
    expect(itemHistory([ev('e1', at, 'action.added')], [cm('c1', at, 'x')], 'i1').map((e) => e.id)).toEqual(['c1', 'e1'])
  })
})

describe('historyWindow', () => {
  // 40 events one minute apart, e0 the oldest: itemHistory hands them newest first.
  const forty = itemHistory(
    Array.from({ length: 40 }, (_, i) => ev(`e${i}`, `2026-12-01T10:${String(i).padStart(2, '0')}:00Z`, 'item.updated')),
    [],
    'i1',
  )

  it('shows one page at first, the newest entries, and counts the older ones', () => {
    expect(HISTORY_PAGE).toBe(15)
    const { visible, rest } = historyWindow(forty, HISTORY_PAGE)
    expect(visible.map((e) => e.id)).toEqual(Array.from({ length: 15 }, (_, i) => `e${39 - i}`))
    expect(rest).toBe(25)
  })

  it('adds a page per press and never counts below zero', () => {
    const two = historyWindow(forty, 30)
    expect(two.visible).toHaveLength(30)
    expect(two.rest).toBe(10)
    const all = historyWindow(forty, 45)
    expect(all.visible).toHaveLength(40)
    expect(all.visible[39].id).toBe('e0')
    expect(all.rest).toBe(0)
  })

  it('a history of one page or less shows whole, with nothing behind the button', () => {
    expect(historyWindow(forty.slice(0, 15), HISTORY_PAGE).rest).toBe(0)
    const three = forty.slice(0, 3)
    expect(historyWindow(three, HISTORY_PAGE)).toEqual({ visible: three, rest: 0 })
    expect(historyWindow([], HISTORY_PAGE)).toEqual({ visible: [], rest: 0 })
  })
})

describe('describeEvent', () => {
  const nameOf = (id: string | null) => (id === 'h' ? 'Heimir' : id === 'a' ? 'Árni' : '?')

  it('describes a status move with Icelandic status names', () => {
    expect(describeEvent(ev('e', null, 'item.status', { from: 'new', to: 'ready' }), nameOf)).toEqual({
      key: 'itemStatus',
      params: { from: 'Nýtt', to: 'Tilbúið til byggingar' },
      fields: [],
    })
  })

  it('names who an item now waits on', () => {
    const e = ev('e', null, 'item.status', { from: 'waiting', to: 'waiting', waiting_on: 'a', waiting_on_from: 'h' })
    expect(describeEvent(e, nameOf)).toEqual({ key: 'itemWaiting', params: { who: 'Árni' }, fields: [] })
  })

  it('lists the changed fields of an update', () => {
    const e = ev('e', null, 'item.updated', { fields: ['summary', 'next_step'] })
    expect(describeEvent(e, nameOf)).toEqual({ key: 'itemUpdated', params: {}, fields: ['summary', 'next_step'] })
  })

  it('lists the changed fields of an action and names a cancel', () => {
    const e = ev('e', null, 'action.updated', { fields: ['body', 'owner'] })
    expect(describeEvent(e, nameOf)).toEqual({ key: 'actionUpdated', params: {}, fields: ['body', 'owner'] })
    expect(describeEvent(ev('e', null, 'action.updated', { fields: 'body' }), nameOf).fields).toEqual([])
    expect(describeEvent(ev('e', null, 'action.cancelled', { reason: 'prófun' }), nameOf).key).toBe('actionCancelled')
  })

  it('names the added file and the plan status', () => {
    expect(describeEvent(ev('e', null, 'file.added', { name: 'spec.md' }), nameOf).params).toEqual({ name: 'spec.md' })
    expect(describeEvent(ev('e2', null, 'file.updated', { name: 'spec.md', file_id: 'f1' }), nameOf)).toMatchObject({ key: 'fileUpdated', params: { name: 'spec.md' } })
    expect(describeEvent(ev('e', null, 'plan.status', { from: 'todo', to: 'done' }), nameOf)).toEqual({
      key: 'planStatus',
      params: { to: 'Lokið' },
      fields: [],
    })
  })

  it('passes the reason of a failed analysis, and uses the bare line without one', () => {
    expect(describeEvent(ev('e', null, 'analysis.failed', { error: ' API 529 ', stage: 'before_write' }), nameOf)).toEqual({
      key: 'analysisFailed',
      params: { error: 'API 529' },
      fields: [],
    })
    for (const data of [{}, { error: '' }, { error: '   ' }, { error: 42 }]) {
      expect(describeEvent(ev('e', null, 'analysis.failed', data), nameOf)).toEqual({
        key: 'analysisFailedBare',
        params: {},
        fields: [],
      })
    }
  })

  it('maps the simple kinds and falls back for unknown ones', () => {
    expect(describeEvent(ev('e', null, 'question.answered'), nameOf).key).toBe('questionAnswered')
    expect(describeEvent(ev('e', null, 'action.done'), nameOf).key).toBe('actionDone')
    expect(describeEvent(ev('e', null, 'ruling.added'), nameOf).key).toBe('rulingAdded')
    expect(describeEvent(ev('e', null, 'analysis.done', { model: 'm' }), nameOf).key).toBe('analysisDone')
    expect(describeEvent(ev('e', null, 'something.new'), nameOf)).toEqual({
      key: 'other',
      params: { kind: 'something.new' },
      fields: [],
    })
  })

  it('survives malformed data', () => {
    expect(describeEvent(ev('e', null, 'item.status', { to: 42 }), nameOf)).toEqual({
      key: 'itemStatus',
      params: { from: '?', to: '?' },
      fields: [],
    })
    expect(describeEvent(ev('e', null, 'item.updated', { fields: 'x' }), nameOf).fields).toEqual([])
  })
})

describe('describeEvent, answers and snoozes', () => {
  const nameOf = () => 'x'
  it('action.done with an answer', () => {
    expect(describeEvent(ev('e', null, 'action.done', { answer: 'yes' }), nameOf)).toMatchObject({ key: 'actionAnswered', params: { answer: 'Já' } })
    expect(describeEvent(ev('e', null, 'action.done', { answer: 'no' }), nameOf)).toMatchObject({ key: 'actionAnswered', params: { answer: 'Nei' } })
  })
  it('action.done with only text', () => {
    expect(describeEvent(ev('e', null, 'action.done', { answer_text: 'Advania' }), nameOf).key).toBe('actionAnsweredText')
  })
  it('action.done with no data stays actionDone', () => {
    expect(describeEvent(ev('e', null, 'action.done', {}), nameOf).key).toBe('actionDone')
  })
  it('snooze and wake', () => {
    expect(describeEvent(ev('e', null, 'action.snoozed', { until: '2026-12-14' }), nameOf)).toMatchObject({ key: 'actionSnoozed', params: { day: '14. des.' } })
    expect(describeEvent(ev('e', null, 'item.snoozed', { until: '2026-12-14' }), nameOf)).toMatchObject({ key: 'itemSnoozed', params: { day: '14. des.' } })
    expect(describeEvent(ev('e', null, 'action.woken'), nameOf)).toMatchObject({ key: 'actionWoken', params: {} })
    expect(describeEvent(ev('e', null, 'item.woken'), nameOf)).toMatchObject({ key: 'itemWoken', params: {} })
  })
})

describe('describeEvent, a card that waits on an outsider', () => {
  const nameOf = () => 'x'
  it('a card snooze with a name reads who and until when', () => {
    expect(describeEvent(ev('e', null, 'item.snoozed', { until: '2026-12-14', waits_for: 'Karen hjá Brynju' }), nameOf)).toEqual({
      key: 'itemWaitsFor',
      params: { who: 'Karen hjá Brynju', day: '14. des.' },
      fields: [],
    })
  })
  it('a plain card snooze reads as before', () => {
    expect(describeEvent(ev('e', null, 'item.snoozed', { until: '2026-12-14', waits_for: null }), nameOf)).toMatchObject({ key: 'itemSnoozed', params: { day: '14. des.' } })
    expect(describeEvent(ev('e', null, 'item.snoozed', { until: '2026-12-14' }), nameOf)).toMatchObject({ key: 'itemSnoozed', params: { day: '14. des.' } })
  })
  it('an action snooze ignores waits_for', () => {
    expect(describeEvent(ev('e', null, 'action.snoozed', { until: '2026-12-14', waits_for: 'Karen' }), nameOf)).toMatchObject({ key: 'actionSnoozed', params: { day: '14. des.' } })
  })
})

describe('commentLine', () => {
  const act = (over: Partial<Action> = {}): Action =>
    ({ id: 'a1', title: 'Senda prófpóst', body: 'Senda prófpóst á Karen.', advice: null, ...over }) as Action
  const inAction = (over: Partial<Comment> = {}): Comment => ({ ...cm('c', null, 'x'), action_id: 'a1', ...over })

  it('a card chat message keeps its line', () => {
    expect(commentLine(cm('c', null, 'x'), [act()], 'svc')).toEqual({ key: 'commentAdded', params: {} })
  })
  it('a note in an action names the action', () => {
    expect(commentLine(inAction(), [act()], 'svc')).toEqual({ key: 'commentInAction', params: { title: 'Senda prófpóst' } })
  })
  it('a question by a person reads as asked', () => {
    expect(commentLine(inAction({ asks: true, user_id: 'u2' }), [act()], 'svc')).toEqual({
      key: 'askedInAction',
      params: { title: 'Senda prófpóst' },
    })
  })
  it('asks by the service user is not a question', () => {
    expect(commentLine(inAction({ asks: true, user_id: 'svc' }), [act()], 'svc').key).toBe('commentInAction')
  })
  it('an old action without a title uses the heading cut from its body', () => {
    const a = act({ title: null, body: 'Fyrsta málsgrein.\n\nÖnnur málsgrein.' })
    expect(commentLine(inAction(), [a], 'svc').params).toEqual({ title: actionParts(a).title })
    expect(commentLine(inAction(), [a], 'svc').params).toEqual({ title: 'Fyrsta málsgrein.' })
  })
  it('without a service user a question by a person still reads as asked', () => {
    expect(commentLine(inAction({ asks: true, user_id: 'u2' }), [act()], null)).toEqual({
      key: 'askedInAction',
      params: { title: 'Senda prófpóst' },
    })
  })
  it('a message whose action is not loaded', () => {
    expect(commentLine(inAction({ action_id: 'gone' }), [act()], 'svc')).toEqual({
      key: 'commentInAction',
      params: { title: '?' },
    })
  })
})

describe('mergeItemEvents', () => {
  const created = ev('c', '2026-11-01T10:00:00Z', 'item.created')
  const snoozed = ev('a', '2026-12-01T10:00:00Z', 'item.snoozed')
  const woken = ev('b', '2026-12-01T10:00:00Z', 'item.woken')
  const untimed = ev('n', null, 'x')
  const other = ev('o', '2026-12-02T10:00:00Z', 'item.created', {}, 'other')

  it('is one list of the card, without doubles, by time and then id, missing times first', () => {
    expect(mergeItemEvents([created, snoozed], [snoozed, woken, other, untimed], 'i1').map((e) => e.id)).toEqual(['n', 'c', 'a', 'b'])
  })

  it('an event only the board holds is kept', () => {
    expect(mergeItemEvents([created], [woken], 'i1').map((e) => e.id)).toEqual(['c', 'b'])
  })

  it("with no own events the board's events of the card stand", () => {
    expect(mergeItemEvents([], [woken, other], 'i1').map((e) => e.id)).toEqual(['b'])
  })

  it("the board's copy of an event wins", () => {
    const newer = { ...snoozed, data: { until: '2026-12-09' } }
    expect(mergeItemEvents([snoozed], [newer], 'i1')[0]).toBe(newer)
  })

  it('two events in one millisecond keep their order by the stamp, not the id', () => {
    const z = ev('z', '2026-12-01T10:00:00.123+00:00', 'item.updated')
    const a = ev('a', '2026-12-01T10:00:00.1235+00:00', 'item.woken')
    expect(mergeItemEvents([z], [a], 'i1').map((e) => e.id)).toEqual(['z', 'a'])
  })
})
