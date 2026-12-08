import { describe, expect, it } from 'vitest'
import { askOf, pendingAsks, replyOf, serviceIdOf, threadsByAction, THREAD_MAX } from './thread'
import type { Comment } from './types'

const C = 'u-c'
const H = 'u-h'
let n = 0
const msg = (user_id: string, extra: Partial<Comment> = {}): Comment => {
  n += 1
  return {
    id: `c${String(n).padStart(3, '0')}`,
    created_at: `2026-12-07T10:${String(n).padStart(2, '0')}:00+00:00`,
    project_id: 'p', item_id: 'i', module_id: null, body: 'x', user_id,
    action_id: 'a', asks: false, reply_to: null, ...extra,
  }
}
const open = { done_at: null, reopened_at: null }
const ids = (list: Comment[]) => list.map((c) => c.id)

describe('thread rules', () => {
  it('THREAD_MAX is 4000', () => expect(THREAD_MAX).toBe(4000))

  it('serviceIdOf finds the service user, or null', () => {
    expect(serviceIdOf([{ user_id: H, is_service: false }, { user_id: C, is_service: true }])).toBe(C)
    expect(serviceIdOf([{ user_id: H, is_service: false }])).toBeNull()
  })

  it('threadsByAction groups by action, in time order, and skips card chat', () => {
    const late = msg(H, { created_at: '2026-12-07T12:00:00+00:00' })
    const early = msg(H, { created_at: '2026-12-07T09:00:00+00:00' })
    const other = msg(H, { action_id: 'b' })
    const chat = msg(H, { action_id: null })
    const threads = threadsByAction([late, early, other, chat])
    expect(ids(threads.get('a') ?? [])).toEqual([early.id, late.id])
    expect(ids(threads.get('b') ?? [])).toEqual([other.id])
    expect(threads.size).toBe(2)
  })

  it('a question waits until the service user replies', () => {
    const q = msg(H, { asks: true })
    expect(ids(askOf(open, [q], C))).toEqual([q.id])
    const r = msg(C, { reply_to: q.id })
    expect(askOf(open, [q, r], C)).toEqual([])
    expect(replyOf(open, [q, r], C)?.id).toBe(r.id)
  })

  it('a note changes nothing', () => {
    const note = msg(H)
    expect(askOf(open, [note], C)).toEqual([])
    expect(replyOf(open, [note], C)).toBeNull()
    const q = msg(H, { asks: true })
    const after = msg(H)
    expect(ids(askOf(open, [q, after], C))).toEqual([q.id])
  })

  it('a reply that names an older question leaves the younger one pending', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C, { reply_to: q1.id })
    expect(ids(askOf(open, [q1, q2, r], C))).toEqual([q2.id])
    expect(replyOf(open, [q1, q2, r], C)).toBeNull()
  })

  it('a reply that names the youngest question answers the older ones too', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C, { reply_to: q2.id })
    expect(askOf(open, [q1, q2, r], C)).toEqual([])
  })

  it('a reply without reply_to answers every question before it', () => {
    const q1 = msg(H, { asks: true })
    const q2 = msg(H, { asks: true })
    const r = msg(C)
    const q3 = msg(H, { asks: true })
    expect(ids(askOf(open, [q1, q2, r, q3], C))).toEqual([q3.id])
  })

  it('a reply that names a message that is not pending changes nothing', () => {
    const q = msg(H, { asks: true })
    const r = msg(C, { reply_to: 'c-unknown' })
    expect(ids(askOf(open, [q, r], C))).toEqual([q.id])
  })

  it('asks true on a message of the service user is not a question', () => {
    expect(askOf(open, [msg(C, { asks: true })], C)).toEqual([])
  })

  it('a closed action waits on nobody, but pendingAsks still sees the question', () => {
    const q = msg(H, { asks: true })
    const closed = { done_at: '2026-12-07T11:00:00+00:00', reopened_at: null }
    expect(askOf(closed, [q], C)).toEqual([])
    expect(replyOf(closed, [q, msg(C)], C)).toBeNull()
    expect(ids(pendingAsks(closed, [q], C))).toEqual([q.id])
  })

  it('a reopen keeps an unanswered question and does not light an old reply again', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T08:00:00+00:00' })
    const r = msg(C, { created_at: '2026-12-07T08:30:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    // asked before the close, never answered: it is Claude's again
    expect(ids(askOf(reopened, [q], C))).toEqual([q.id])
    // asked and answered before the close: nothing pending, and no mark
    expect(askOf(reopened, [q, r], C)).toEqual([])
    expect(replyOf(reopened, [q, r], C)).toBeNull()
    // asked again after the reopen, then answered: the mark is back
    const q2 = msg(H, { asks: true, created_at: '2026-12-07T09:30:00+00:00' })
    expect(ids(askOf(reopened, [q, r, q2], C))).toEqual([q2.id])
    const r2 = msg(C, { reply_to: q2.id, created_at: '2026-12-07T09:40:00+00:00' })
    expect(replyOf(reopened, [q, r, q2, r2], C)?.id).toBe(r2.id)
  })

  it('a question asked before a reopen and answered after it lights the mark', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T08:00:00+00:00' })
    const r = msg(C, { reply_to: q.id, created_at: '2026-12-07T09:30:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    expect(askOf(reopened, [q, r], C)).toEqual([])
    expect(replyOf(reopened, [q, r], C)?.id).toBe(r.id)
  })

  it('a question asked before a reopen, answered after it, then asked again, has no mark', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T08:00:00+00:00' })
    const r = msg(C, { reply_to: q.id, created_at: '2026-12-07T09:30:00+00:00' })
    const q2 = msg(H, { asks: true, created_at: '2026-12-07T09:40:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    expect(replyOf(reopened, [q, r, q2], C)).toBeNull()
    expect(ids(askOf(reopened, [q, r, q2], C))).toEqual([q2.id])
  })

  it('a question written at the very moment of the reopen, answered after it, lights the mark', () => {
    const q = msg(H, { asks: true, created_at: '2026-12-07T09:00:00+00:00' })
    const r = msg(C, { reply_to: q.id, created_at: '2026-12-07T09:30:00+00:00' })
    const reopened = { done_at: null, reopened_at: '2026-12-07T09:00:00+00:00' }
    expect(ids(askOf(reopened, [q], C))).toEqual([q.id])
    expect(askOf(reopened, [q, r], C)).toEqual([])
    expect(replyOf(reopened, [q, r], C)?.id).toBe(r.id)
  })

  it('the reply mark goes when the owner asks again', () => {
    const q = msg(H, { asks: true })
    const r = msg(C)
    const q2 = msg(H, { asks: true })
    expect(replyOf(open, [q, r, q2], C)).toBeNull()
  })

  it('a message of the service user with no question in the thread is not a reply', () => {
    expect(replyOf(open, [msg(C)], C)).toBeNull()
  })

  it('without a service user nothing is ever answered and nothing is a reply', () => {
    const q = msg(H, { asks: true })
    expect(ids(askOf(open, [q, msg(C)], null))).toEqual([q.id])
    expect(replyOf(open, [q, msg(C)], null)).toBeNull()
  })
})
