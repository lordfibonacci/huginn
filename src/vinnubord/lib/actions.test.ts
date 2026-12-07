import { describe, it, expect } from 'vitest'
import type { TFunction } from 'i18next'
import { actionParts, answerView, answerWords, groupActions, paragraphs } from './actions'
import type { Action } from './types'

describe('actionParts', () => {
  it('a title wins', () => {
    expect(actionParts({ title: 'T', body: 'meginmál', advice: 'ráð' })).toEqual({ title: 'T', body: 'meginmál', advice: 'ráð' })
  })
  it('three part body: heading, text, advice', () => {
    const body = 'Senda prófpóst\n\nClaude þarf eitt eintak.\nÍ tveimur línum.\n\nRáðlegging: Gerðu þetta fyrst.'
    expect(actionParts({ title: null, body, advice: null })).toEqual({
      title: 'Senda prófpóst', body: 'Claude þarf eitt eintak.\nÍ tveimur línum.', advice: 'Gerðu þetta fyrst.',
    })
  })
  it('single paragraph', () => {
    const body = 'Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í lykilorðastjóra og segja Árna frá.'
    const p = actionParts({ title: null, body, advice: null })
    expect(p.title).toBe('Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í')
    expect(p.body).toBe(body)
    expect(p.advice).toBeNull()
  })
  it('a first paragraph over 120 characters is not a heading', () => {
    const long = 'a'.repeat(121)
    const p = actionParts({ title: null, body: `${long}\n\nmeira`, advice: null })
    expect(p.title).toBe('a'.repeat(90))
    expect(p.body).toBe(`${long}\n\nmeira`)
  })
  it('CRLF bodies split like LF bodies', () => {
    expect(actionParts({ title: null, body: 'Fyrirsögn\r\n\r\nTexti', advice: null }).title).toBe('Fyrirsögn')
  })
  it('an explicit advice column beats an advice paragraph', () => {
    expect(actionParts({ title: 'T', body: 'x\n\nRáðlegging: gamalt', advice: 'nýtt' }).advice).toBe('nýtt')
  })
})

let n = 0
function act(over: Partial<Action> = {}): Action {
  n += 1
  return {
    id: `a${n}`, created_at: '2026-12-01T00:00:00Z', project_id: 'p', item_id: 'i1', body: 'b', owner: 'u',
    created_by: null, payload: null, done_at: null, done_by: null, updated_at: null, updated_by: null,
    cancelled: false, cancel_reason: null, title: null, advice: null, kind: 'check', answer: null,
    answer_text: null, snoozed_until: null, snooze_reason: null, handled_at: null, handled_by: null, reopened_at: null, ...over,
  }
}

describe('groupActions', () => {
  const today = '2026-12-07'
  it('splits active, snoozed and closed', () => {
    const open = act({ id: 'open' })
    const today1 = act({ id: 'today', snoozed_until: today })
    const later = act({ id: 'later', snoozed_until: '2026-12-08' })
    const done = act({ id: 'done', done_at: '2026-12-02T00:00:00Z' })
    const cancelled = act({ id: 'cancelled', cancelled: true })
    const g = groupActions([open, today1, later, done, cancelled], today)
    expect(g.active.map((a) => a.id)).toEqual(['open', 'today'])
    expect(g.snoozed.map((a) => a.id)).toEqual(['later'])
    expect(g.closed.map((a) => a.id)).toEqual(['cancelled', 'done'])
  })
  it('each group is oldest first, ties by id', () => {
    const a = act({ id: 'b', created_at: '2026-12-02T00:00:00Z' })
    const b = act({ id: 'c', created_at: '2026-12-01T00:00:00Z' })
    const c = act({ id: 'a', created_at: '2026-12-02T00:00:00Z' })
    expect(groupActions([a, b, c], today).active.map((x) => x.id)).toEqual(['c', 'a', 'b'])
  })
})

describe('answerView', () => {
  const closed = { done_at: '2026-12-02T00:00:00Z' }
  it('yes with a note', () => {
    expect(answerView(act({ ...closed, kind: 'yesno', answer: 'yes', answer_text: 'með fyrirvara' }))).toEqual({ tone: 'yes', note: 'með fyrirvara' })
  })
  it('no without a note', () => {
    expect(answerView(act({ ...closed, kind: 'yesno', answer: 'no' }))).toEqual({ tone: 'no', note: '' })
  })
  it('text', () => {
    expect(answerView(act({ ...closed, kind: 'text', answer_text: 'Advania' }))).toEqual({ tone: 'text', note: 'Advania' })
  })
  it('a closed check is done', () => {
    expect(answerView(act({ ...closed }))).toEqual({ tone: 'done', note: '' })
  })
  it('cancelled carries the reason', () => {
    expect(answerView(act({ cancelled: true, done_at: null, cancel_reason: 'planið breyttist' }))).toEqual({ tone: 'cancelled', note: 'planið breyttist' })
  })
  it('open is null', () => {
    expect(answerView(act({ kind: 'yesno' }))).toBeNull()
  })
})

describe('paragraphs', () => {
  it('splits on blank lines, trims, drops empty', () => {
    expect(paragraphs('a\r\n\r\n b \n\n\n')).toEqual(['a', 'b'])
  })
})

describe('answerWords', () => {
  const t = ((key: string, opts?: { text?: string }) => (opts?.text !== undefined ? `${key}:${opts.text}` : key)) as unknown as TFunction
  it('yes or no keeps the note after it', () => {
    expect(answerWords({ tone: 'no', note: ' seinna ' }, t)).toEqual({ answer: 'vinnubord.panel.act.no', note: 'seinna' })
  })
  it('a text answer shows once, with no note', () => {
    expect(answerWords({ tone: 'text', note: 'Advania' }, t)).toEqual({ answer: 'vinnubord.panel.act.answerText:Advania', note: '' })
  })
  it('cancelled carries its reason as the note', () => {
    expect(answerWords({ tone: 'cancelled', note: 'prufa' }, t)).toEqual({ answer: 'vinnubord.panel.actionCancelled', note: 'prufa' })
  })
})
