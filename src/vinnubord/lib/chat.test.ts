import { describe, it, expect, vi } from 'vitest'
import { cardChat, chatRows, drawnMessages, latestForeignCommentAt, linkParts, threadRows } from './chat'
import { formatDay, formatTime } from '../../shared/lib/dateUtils'
import type { Comment, Participant } from './types'

// formatDay reads i18n; a stub keeps the test free of the browser language detector.
vi.mock('../../shared/i18n', () => ({ default: { language: 'en', t: (key: string) => key } }))

const ps: Participant[] = [
  { id: 'p1', created_at: null, project_id: 'pr', user_id: 'me', display_name: 'Heimir', short: 'H', is_service: false },
  { id: 'p2', created_at: null, project_id: 'pr', user_id: 'a', display_name: 'Árni', short: 'Á', is_service: false },
  { id: 'p3', created_at: null, project_id: 'pr', user_id: 'c', display_name: 'Claude', short: 'C', is_service: true },
]
const c = (id: string, user: string, at: string, body = id): Comment =>
  ({ id, created_at: at, project_id: 'pr', item_id: 'i1', module_id: null, body, user_id: user, action_id: null, asks: false, reply_to: null })
const never = () => false

describe('chatRows', () => {
  it('orders by time, one day row per day, who by viewer and service', () => {
    const rows = chatRows([c('2', 'me', '2026-10-31T11:42:00Z'), c('1', 'a', '2026-10-31T11:20:00Z'), c('3', 'c', '2026-11-03T16:05:00Z')], ps, 'i1', 'me', never)
    expect(rows.map((r) => r.type)).toEqual(['day', 'message', 'message', 'day', 'message'])
    expect(rows.filter((r) => r.type === 'message').map((r) => r.type === 'message' && r.who)).toEqual(['them', 'me', 'claude'])
  })
  it('puts one new row before the first fresh message', () => {
    const fresh = (at: string | null) => at !== null && at >= '2026-11-02'
    const rows = chatRows([c('1', 'a', '2026-11-01T10:00:00Z'), c('2', 'a', '2026-11-03T10:00:00Z'), c('3', 'a', '2026-11-03T11:00:00Z')], ps, 'i1', 'me', fresh)
    expect(rows.map((r) => r.type)).toEqual(['day', 'message', 'day', 'new', 'message', 'message'])
    expect(rows.filter((r) => r.type === 'new')).toHaveLength(1)
  })
  it('skips other items, unknown author is them with ?', () => {
    const rows = chatRows([{ ...c('1', 'a', '2026-11-01T10:00:00Z'), item_id: 'x' }, c('2', 'gone', '2026-11-01T10:00:00Z')], ps, 'i1', 'me', never)
    expect(rows).toHaveLength(2)
    expect(rows[1]).toMatchObject({ who: 'them', short: '?', name: '?' })
  })
  it('a null created_at sorts first and gets no day row of its own', () => {
    const rows = chatRows([{ ...c('1', 'a', '2026-11-01T10:00:00Z'), created_at: null }, c('2', 'a', '2026-11-01T10:00:00Z')], ps, 'i1', 'me', never)
    expect(rows.map((r) => r.type)).toEqual(['message', 'day', 'message'])
  })
})

describe('latestForeignCommentAt', () => {
  it('newest comment on the item by someone else, null when none', () => {
    const cs = [c('1', 'a', '2026-11-01T10:00:00Z'), c('2', 'me', '2026-11-03T10:00:00Z'), { ...c('3', 'a', '2026-11-04T10:00:00Z'), item_id: 'x' }]
    expect(latestForeignCommentAt(cs, 'i1', 'me')).toBe('2026-11-01T10:00:00Z')
    expect(latestForeignCommentAt(cs, 'y', 'me')).toBeNull()
  })
})

describe('formatDay', () => {
  // Local noon, so the local day never shifts with the time zone.
  const now = new Date(2026, 10, 3, 12, 0)
  it('today and yesterday by name, no time', () => {
    expect(formatDay(new Date(2026, 10, 3, 8, 5).toISOString(), now)).toBe('dates.today')
    expect(formatDay(new Date(2026, 10, 2, 23, 30).toISOString(), now)).toBe('dates.yesterday')
  })
  it('an older day is day and month, with the year only in another year', () => {
    expect(formatDay(new Date(2026, 9, 30, 9, 0).toISOString(), now)).toBe('October 30')
    expect(formatDay(new Date(2025, 9, 30, 9, 0).toISOString(), now)).toBe('October 30, 2025')
  })
  it('an invalid date is empty', () => {
    expect(formatDay('nope', now)).toBe('')
  })
})

describe('formatTime', () => {
  it('the clock time alone, 24 hour, on any day', () => {
    expect(formatTime(new Date(2026, 10, 3, 11, 20).toISOString())).toBe('11:20')
    expect(formatTime(new Date(2025, 9, 30, 16, 5).toISOString())).toBe('16:05')
  })
  it('an invalid date is empty', () => {
    expect(formatTime('nope')).toBe('')
  })
})

describe('linkParts', () => {
  it('plain text stays one part', () => {
    expect(linkParts('engin slóð hér')).toEqual([{ text: 'engin slóð hér' }])
  })
  it('an address is a link, the text around it stays text', () => {
    expect(linkParts('sjá https://huginn.pro/p/metta núna')).toEqual([
      { text: 'sjá ' },
      { text: 'https://huginn.pro/p/metta', href: 'https://huginn.pro/p/metta' },
      { text: ' núna' },
    ])
  })
  it('trailing punctuation and closing brackets are text, not link', () => {
    expect(linkParts('Sjá https://a.is/x.')).toEqual([
      { text: 'Sjá ' },
      { text: 'https://a.is/x', href: 'https://a.is/x' },
      { text: '.' },
    ])
    expect(linkParts('(http://a.is/b?c=1), og [https://b.is]!')).toEqual([
      { text: '(' },
      { text: 'http://a.is/b?c=1', href: 'http://a.is/b?c=1' },
      { text: '), og [' },
      { text: 'https://b.is', href: 'https://b.is' },
      { text: ']!' },
    ])
    for (const p of [',', ';', ':', '?', '!']) {
      expect(linkParts(`https://a.is${p}`)).toEqual([{ text: 'https://a.is', href: 'https://a.is' }, { text: p }])
    }
  })
  it('a bare scheme with nothing after it is text', () => {
    expect(linkParts('https://.')).toEqual([{ text: 'https://.' }])
  })
})

describe('cardChat', () => {
  it('action messages are not card chat', () => {
    const inAction = { ...c('2', 'a', '2026-11-03T10:00:00Z'), action_id: 'a' }
    const comments = [c('1', 'a', '2026-11-01T10:00:00Z'), inAction, c('3', 'c', '2026-11-02T10:00:00Z')]
    expect(cardChat(comments, 'i1').map((x) => x.id)).toEqual(['1', '3'])
    expect(chatRows(comments, ps, 'i1', 'me', never).filter((r) => r.type === 'message')).toHaveLength(2)
    expect(latestForeignCommentAt(comments, 'i1', 'me')).toBe('2026-11-02T10:00:00Z')
  })
})

describe('threadRows', () => {
  const t = (id: string, user: string, at: string, asks = false): Comment => ({ ...c(id, user, at), action_id: 'a', asks })
  it('day rows, who and no new row', () => {
    const rows = threadRows([t('1', 'me', '2026-10-31T11:20:00Z'), t('2', 'a', '2026-10-31T11:30:00Z'), t('3', 'c', '2026-11-03T16:05:00Z')], ps, 'me')
    expect(rows.map((r) => r.type)).toEqual(['day', 'message', 'message', 'day', 'message'])
    expect(rows.filter((r) => r.type === 'message').map((r) => r.type === 'message' && r.who)).toEqual(['me', 'them', 'claude'])
    expect(rows.some((r) => r.type === 'new')).toBe(false)
  })
  it('marks a question by a person, not one by the service user', () => {
    const rows = threadRows([t('1', 'a', '2026-10-31T11:20:00Z', true), t('2', 'c', '2026-10-31T11:30:00Z', true), t('3', 'a', '2026-10-31T11:40:00Z', false)], ps, 'me')
    expect(rows.filter((r) => r.type === 'message').map((r) => r.type === 'message' && r.asks)).toEqual([true, false, false])
  })
  it('keeps the order it is given', () => {
    const rows = threadRows([t('2', 'a', '2026-11-03T10:00:00Z'), t('1', 'a', '2026-11-01T10:00:00Z')], ps, 'me')
    expect(rows.filter((r) => r.type === 'message').map((r) => r.type === 'message' && r.id)).toEqual(['2', '1'])
  })
})

describe('chatRows asks', () => {
  it('rows carry asks false', () => {
    const rows = chatRows([{ ...c('1', 'a', '2026-11-01T10:00:00Z'), asks: true }, c('2', 'c', '2026-11-02T10:00:00Z')], ps, 'i1', 'me', never)
    const msgs = rows.filter((r) => r.type === 'message')
    expect(msgs).toHaveLength(2)
    expect(msgs.every((r) => r.type === 'message' && r.asks === false)).toBe(true)
  })
})

describe('drawnMessages', () => {
  const m = (id: string, body: string) => ({ id, body })
  const pics = new Map<string, unknown>([['p', [1]]])

  it('keeps a message with text', () => {
    expect(drawnMessages([m('t', 'hello')], new Map())).toEqual([m('t', 'hello')])
  })

  it('keeps an empty message with a picture', () => {
    expect(drawnMessages([m('p', '')], pics)).toEqual([m('p', '')])
  })

  it('drops an empty or blank message without a picture', () => {
    expect(drawnMessages([m('a', ''), m('b', '  ')], pics)).toEqual([])
  })

  it('keeps the order', () => {
    const list = [m('2', 'b'), m('p', ''), m('x', ''), m('1', 'a')]
    expect(drawnMessages(list, pics).map((c) => c.id)).toEqual(['2', 'p', '1'])
  })
})
