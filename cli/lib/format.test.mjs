import { describe, it, expect } from 'vitest'
import {
  STATUS_NOTE,
  briefCounts,
  briefLine,
  filterSince,
  itemLine,
  mineText,
  oneLine,
  participantByShort,
  statusMarkdown,
  unanswered,
  unansweredJson,
  unansweredText,
  unhandledAnswers,
  whoamiText,
} from './format.mjs'

const TODAY = '2026-12-07'

const C = { id: 'p-c', user_id: 'u-c', short: 'C', display_name: 'Claude', is_service: true, project_id: 'pr' }
const H = { id: 'p-h', user_id: 'u-h', short: 'H', display_name: 'Heimir', is_service: false, project_id: 'pr' }
const A = { id: 'p-a', user_id: 'u-a', short: 'Á', display_name: 'Árni', is_service: false, project_id: 'pr' }
const X = { id: 'p-x', user_id: 'u-x', short: 'X', display_name: 'Xena', is_service: false, project_id: 'pr' }
const participants = [H, A, C, X]

function item(id, status, extra = {}) {
  return {
    id,
    project_id: 'pr',
    module_id: null,
    title: `Verk ${id}`,
    status,
    waiting_on: null,
    created_by: 'u-h',
    created_at: '2026-10-01T00:00:00+00:00',
    updated_at: '2026-10-30T10:00:00+00:00',
    closed_at: null,
    snoozed_until: null,
    snooze_reason: null,
    tags: [],
    ...extra,
  }
}

function board(items, extra = {}) {
  return {
    project: { id: 'pr', slug: 'metta', name: 'Metta' },
    participants,
    packages: [],
    modules: [],
    items,
    plans: [],
    files: [],
    questions: [],
    actions: [],
    rulings: [],
    comments: [],
    events: [],
    reads: [],
    ...extra,
  }
}

const items = [
  item('i01', 'new', { updated_at: '2026-10-28T08:00:00+00:00' }),
  item('i02', 'waiting', { waiting_on: 'u-c', updated_at: '2026-10-31T09:00:00+00:00' }),
  item('i03', 'waiting', { waiting_on: 'u-h' }),
  item('i04', 'waiting', { waiting_on: 'u-a' }),
  item('i05', 'waiting', { waiting_on: null }),
  item('i06', 'ready'),
  // A snoozed card: waits on H until 2026-12-14.
  item('i07', 'waiting', { waiting_on: 'u-h', snoozed_until: '2026-12-14', snooze_reason: 'Bíður RV' }),
  item('i08', 'parked'),
  item('i09', 'done', { closed_at: '2026-10-30T10:00:00+00:00' }),
  item('i10', 'dropped', { closed_at: '2026-10-30T10:00:00+00:00' }),
  item('i11', 'waiting', { waiting_on: 'u-x' }),
  // Same group as i02: one newer, one with the same stamp as i02 to test the id tie break.
  item('i12', 'waiting', { waiting_on: 'u-c', updated_at: '2026-10-31T11:00:00+00:00' }),
  item('i00', 'waiting', { waiting_on: 'u-c', updated_at: '2026-10-31T09:00:00.000Z' }),
  // The one building card, so the default view pins the Í byggingu group.
  item('i14', 'building'),
]

function action(id, extra = {}) {
  return {
    id,
    item_id: 'i02',
    owner: 'u-h',
    title: null,
    kind: 'check',
    body: '',
    advice: null,
    payload: null,
    answer: null,
    answer_text: null,
    done_at: null,
    done_by: null,
    cancelled: false,
    handled_at: null,
    snoozed_until: null,
    snooze_reason: null,
    created_at: '2026-10-31T09:00:00+00:00',
    updated_at: null,
    updated_by: null,
    ...extra,
  }
}

const actions = [
  action('a1', { kind: 'yesno', title: 'Má þetta standa?', body: 'Meginmál\ní einni línu.', advice: 'Já.' }),
  action('a2', {
    owner: 'u-a', body: 'Búið handtak', done_at: '2026-10-31T10:00:00+00:00', done_by: 'u-a',
    handled_at: '2026-10-31T10:00:00+00:00', created_at: '2026-10-31T08:00:00+00:00',
  }),
  // A snoozed open action on i02, owned by Á.
  action('a5', {
    owner: 'u-a', title: 'Bíða eftir RV', snoozed_until: '2026-12-14', snooze_reason: 'Bíður RV',
    created_at: '2026-10-31T09:20:00+00:00',
  }),
  // Closed by H, not yet handled: "Svarað síðan síðast".
  action('a9', {
    kind: 'yesno', title: 'Má þetta standa?', answer: 'no', answer_text: 'af því',
    done_at: '2026-12-07T10:00:00+00:00', done_by: 'u-h', created_at: '2026-10-31T08:30:00+00:00',
  }),
]
const questions = [
  { id: 'q1', item_id: 'i02', asked_to: 'u-a', body: 'Hvaða litur?', answer: null, answered_at: null, created_at: '2026-10-31T09:30:00+00:00' },
  { id: 'q2', item_id: 'i02', asked_to: 'u-a', body: 'Svarað', answer: 'Blár', answered_at: '2026-10-31T09:40:00+00:00', created_at: '2026-10-31T09:10:00+00:00' },
  { id: 'q3', item_id: 'i05', asked_to: null, body: 'Opin spurning', answer: null, answered_at: null, created_at: '2026-10-31T09:30:00+00:00' },
]

const data = board(items, { actions, questions })

// The picture row of a chat message (0022); tests set comment_id.
const PIC = {
  id: 'f1aaaaaa-0000-4000-8000-000000000001',
  name: 'skjaskot-2026-12-08-1432.png',
  comment_id: null,
  item_id: 'i02',
  size: 2048,
  mime: 'image/png',
  storage_path: 'pr/i02/x_skjaskot.png',
  created_at: '2026-12-08T14:32:00+00:00',
}

describe('itemLine', () => {
  it('reads tone, title, status, who and when', () => {
    expect(itemLine(items[0], participants)).toBe('[gold] Verk i01, Nýtt, frá H, 2026-10-28T08:00:00.000Z #i01')
    expect(itemLine(items[3], participants)).toBe('[lilac] Verk i04, Bíður, bíður Á, 2026-10-30T10:00:00.000Z #i04')
    expect(itemLine(items[1], participants)).toBe('[gold] Verk i02, Bíður, bíður C, 2026-10-31T09:00:00.000Z #i02')
  })

  it('names the creator when the item is not waiting, even with a stale waiting_on', () => {
    expect(itemLine(item('s', 'building', { waiting_on: 'u-a' }), participants)).toBe(
      '[teal] Verk s, Í byggingu, frá H, 2026-10-30T10:00:00.000Z #s',
    )
  })

  it('keeps a multi line title on one line', () => {
    expect(itemLine(item('z', 'ready', { title: 'Tvær\n  línur ' }), participants)).toBe(
      '[teal] Tvær línur, Tilbúið til byggingar, frá H, 2026-10-30T10:00:00.000Z #z',
    )
  })

  it('ends with the first 8 characters of the id, so a write command can take it', () => {
    const full = item('1a2b3c4d-0000-4000-8000-000000000001', 'new', { title: 'Langt' })
    expect(itemLine(full, participants)).toBe('[gold] Langt, Nýtt, frá H, 2026-10-30T10:00:00.000Z #1a2b3c4d')
  })
})

const SKIP = 'Ekki talið upp hér, sjá huginn pull --all.'
const ANSWERED = [
  '## Svarað síðan síðast',
  '- H, 2026-12-07T10:00:00.000Z: Nei, af því. Má þetta standa? (Verk i02 #i02) #a9',
  '',
]

describe('statusMarkdown', () => {
  const opts = { today: TODAY }

  it('is the same string twice for the same data and day', () => {
    expect(statusMarkdown(data, participants, opts)).toBe(statusMarkdown(data, participants, opts))
    expect(statusMarkdown(data, participants, { today: TODAY, all: true })).toBe(
      statusMarkdown(data, participants, { today: TODAY, all: true }),
    )
  })

  it('does not depend on the order rows arrive in', () => {
    const shuffled = board([...items].reverse(), { actions: [...actions].reverse(), questions: [...questions].reverse() })
    for (const all of [false, true]) {
      expect(statusMarkdown(shuffled, [...participants].reverse(), { today: TODAY, all })).toBe(
        statusMarkdown(data, participants, { today: TODAY, all }),
      )
    }
  })

  it('default: new answers on top, the active groups, short action lines, Frestað and Í bið only counted', () => {
    expect(statusMarkdown(data, participants, opts)).toBe(
      [
        '# Staða: Metta',
        '',
        STATUS_NOTE,
        '',
        ...ANSWERED,
        '## Nýtt',
        '- [gold] Verk i01, Nýtt, frá H, 2026-10-28T08:00:00.000Z #i01',
        '',
        '## Bíður ákvörðunar',
        '- [lilac] Verk i05, Bíður, frá H, 2026-10-30T10:00:00.000Z #i05',
        '  - Spurning: Opin spurning #q3',
        '',
        '## Bíður Claude',
        '- [gold] Verk i12, Bíður, bíður C, 2026-10-31T11:00:00.000Z #i12',
        '- [gold] Verk i00, Bíður, bíður C, 2026-10-31T09:00:00.000Z #i00',
        '- [gold] Verk i02, Bíður, bíður C, 2026-10-31T09:00:00.000Z #i02',
        '  - Handtak, H, Já eða nei: Má þetta standa? #a1',
        '  - (1 frestað handtak)',
        '  - Spurning til Á: Hvaða litur? #q1',
        '',
        '## Bíður Árna',
        '- [lilac] Verk i04, Bíður, bíður Á, 2026-10-30T10:00:00.000Z #i04',
        '',
        '## Bíður Heimis',
        '- [lilac] Verk i03, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i03',
        '',
        '## Bíður: Xena',
        '- [lilac] Verk i11, Bíður, bíður X, 2026-10-30T10:00:00.000Z #i11',
        '',
        '## Tilbúið til byggingar',
        '- [teal] Verk i06, Tilbúið til byggingar, frá H, 2026-10-30T10:00:00.000Z #i06',
        '',
        '## Í byggingu',
        '- [teal] Verk i14, Í byggingu, frá H, 2026-10-30T10:00:00.000Z #i14',
        '',
        '## Frestað (1)',
        SKIP,
        '',
        '## Í bið (1)',
        SKIP,
        '',
      ].join('\n'),
    )
  })

  it('default: a check action has no kind part and two snoozed actions read as one line', () => {
    const check = action('a1', { title: 'Keyra SQL', body: 'Lengri skýring' })
    const second = action('a6', { owner: 'u-c', title: 'Seinna', snoozed_until: '2026-12-20', created_at: '2026-10-31T09:25:00+00:00' })
    const md = statusMarkdown(board(items, { actions: [check, actions[2], second], questions }), participants, opts)
    expect(md).toContain('  - Handtak, H: Keyra SQL #a1\n  - (2 frestuð handtök)\n')
    expect(md).not.toContain('Lengri skýring')
    expect(md).not.toContain('Seinna')
  })

  it('no Svarað, Frestað or Í bið heading when there is nothing under it', () => {
    const quiet = board(
      items.filter((i) => i.id !== 'i07' && i.id !== 'i08'),
      { actions: actions.filter((a) => a.id !== 'a9'), questions },
    )
    for (const all of [false, true]) {
      const md = statusMarkdown(quiet, participants, { today: TODAY, all })
      expect(md).not.toContain('Svarað síðan síðast')
      expect(md).not.toContain('## Frestað')
      expect(md).not.toContain('## Í bið')
    }
  })

  it('a snoozed card is back in its group once its day has come', () => {
    const md = statusMarkdown(data, participants, { today: '2026-12-14' })
    expect(md).toContain(
      '## Bíður Heimis\n- [lilac] Verk i03, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i03\n- [lilac] Verk i07, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i07\n',
    )
    expect(md).not.toContain('## Frestað')
  })

  it('all: everything listed, Frestað before Í bið, open actions in full', () => {
    const md = statusMarkdown(data, participants, { today: TODAY, all: true })
    expect(md).toBe(
      [
        '# Staða: Metta',
        '',
        STATUS_NOTE,
        '',
        ...ANSWERED,
        '## Nýtt',
        '- [gold] Verk i01, Nýtt, frá H, 2026-10-28T08:00:00.000Z #i01',
        '',
        '## Bíður ákvörðunar',
        '- [lilac] Verk i05, Bíður, frá H, 2026-10-30T10:00:00.000Z #i05',
        '  - Spurning: Opin spurning #q3',
        '',
        '## Bíður Claude',
        '- [gold] Verk i12, Bíður, bíður C, 2026-10-31T11:00:00.000Z #i12',
        '- [gold] Verk i00, Bíður, bíður C, 2026-10-31T09:00:00.000Z #i00',
        '- [gold] Verk i02, Bíður, bíður C, 2026-10-31T09:00:00.000Z #i02',
        '  - Handtak, H, Já eða nei: Má þetta standa? Meginmál í einni línu. Ráðlegging: Já. #a1',
        '  - Handtak, Á, frestað til 2026-12-14 (Bíður RV): Bíða eftir RV #a5',
        '  - Spurning til Á: Hvaða litur? #q1',
        '',
        '## Bíður Árna',
        '- [lilac] Verk i04, Bíður, bíður Á, 2026-10-30T10:00:00.000Z #i04',
        '',
        '## Bíður Heimis',
        '- [lilac] Verk i03, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i03',
        '',
        '## Bíður: Xena',
        '- [lilac] Verk i11, Bíður, bíður X, 2026-10-30T10:00:00.000Z #i11',
        '',
        '## Tilbúið til byggingar',
        '- [teal] Verk i06, Tilbúið til byggingar, frá H, 2026-10-30T10:00:00.000Z #i06',
        '',
        '## Í byggingu',
        '- [teal] Verk i14, Í byggingu, frá H, 2026-10-30T10:00:00.000Z #i14',
        '',
        '## Frestað',
        '- [stone] Verk i07, Frestað til 2026-12-14 (Bíður RV), bíður H, 2026-10-30T10:00:00.000Z #i07',
        '',
        '## Í bið',
        '- [stone] Verk i08, Í bið, frá H, 2026-10-30T10:00:00.000Z #i08',
        '',
      ].join('\n'),
    )
  })

  it('all: a snoozed and edited action, and a snoozed card without a reason', () => {
    const a1 = { ...actions[0], snoozed_until: '2026-12-14', snooze_reason: 'Bíður RV', updated_at: '2026-11-01T10:00:00+00:00', updated_by: 'u-c' }
    const i07 = { ...items[6], snooze_reason: null }
    const md = statusMarkdown(
      board(items.map((i) => (i.id === 'i07' ? i07 : i)), { actions: [a1, ...actions.slice(1)], questions }),
      participants,
      { today: TODAY, all: true },
    )
    expect(md).toContain(
      '  - Handtak, H, Já eða nei, frestað til 2026-12-14 (Bíður RV): Má þetta standa? Meginmál í einni línu. Ráðlegging: Já., breytt 2026-11-01T10:00:00.000Z af C #a1\n',
    )
    expect(md).toContain('- [stone] Verk i07, Frestað til 2026-12-14, bíður H, 2026-10-30T10:00:00.000Z #i07\n')
  })

  it('all: a legacy action without a title prints its text once', () => {
    const legacy = action('a1', { body: 'Keyra SQL\ní ritli' })
    const md = statusMarkdown(board(items, { actions: [legacy], questions }), participants, { today: TODAY, all: true })
    expect(md).toContain('  - Handtak, H: Keyra SQL í ritli #a1\n')
  })

  it('leaves out a cancelled action and a closed one under the card', () => {
    const cancelled = action('a3', {
      body: 'Fellt', done_at: '2026-11-01T11:00:00+00:00', done_by: 'u-c', cancelled: true, cancel_reason: 'breyttist',
      handled_at: '2026-11-01T11:00:00+00:00',
    })
    const md = statusMarkdown(board(items, { actions: [...actions, cancelled], questions }), participants, { today: TODAY, all: true })
    expect(md).not.toContain('Fellt')
    expect(md).not.toContain('Búið handtak')
  })

  it('leaves out done and dropped items and says so on an empty board', () => {
    const closed = board([items[8], items[9]])
    expect(statusMarkdown(closed, participants, opts)).toBe('# Staða: Metta\n\nEkkert opið verk.\n')
  })
})

describe('unhandledAnswers', () => {
  it('closed by a person, not cancelled, not handled, oldest done_at first', () => {
    const older = action('a8', { done_at: '2026-12-06T09:00:00+00:00', done_by: 'u-a', item_id: 'i04' })
    const cancelled = action('a7', { done_at: '2026-12-05T09:00:00+00:00', done_by: 'u-h', cancelled: true })
    const d = board(items, { actions: [...actions, older, cancelled], questions })
    expect(unhandledAnswers(d).map((a) => a.id)).toEqual(['a8', 'a9'])
  })

  it('answerText is one line', () => {
    const text = action('a9', {
      kind: 'text', title: 'Hvað?', answer_text: 'lína 1\nlína 2\u001b[31m', done_at: '2026-12-07T10:00:00+00:00', done_by: 'u-h',
    })
    const md = statusMarkdown(board(items, { actions: [text], questions }), participants, { today: TODAY })
    expect(md).toContain('- H, 2026-12-07T10:00:00.000Z: Svar: lína 1 lína 2[31m. Hvað? (Verk i02 #i02) #a9\n')
  })

  it('the answer line drops one end mark of the answer before its own full stop', () => {
    const done = { done_at: '2026-12-07T10:00:00+00:00', done_by: 'u-h' }
    const marked = [
      action('a9', { kind: 'yesno', title: 'Má þetta standa?', answer: 'no', answer_text: 'Nei takk.', ...done }),
      action('b1', { kind: 'text', title: 'Hvaða litur?', answer_text: 'Blár!', ...done, done_at: '2026-12-07T11:00:00+00:00' }),
      action('b2', { kind: 'text', title: 'Hvenær?', answer_text: 'Veit ekki...', ...done, done_at: '2026-12-07T12:00:00+00:00' }),
    ]
    const md = statusMarkdown(board(items, { actions: marked, questions }), participants, { today: TODAY })
    expect(md).toContain(
      [
        '## Svarað síðan síðast',
        '- H, 2026-12-07T10:00:00.000Z: Nei, Nei takk. Má þetta standa? (Verk i02 #i02) #a9',
        '- H, 2026-12-07T11:00:00.000Z: Svar: Blár. Hvaða litur? (Verk i02 #i02) #b1',
        '- H, 2026-12-07T12:00:00.000Z: Svar: Veit ekki... Hvenær? (Verk i02 #i02) #b2',
        '',
      ].join('\n'),
    )
  })
})

describe('mineText', () => {
  const mineBoard = board(
    [
      item('i02', 'waiting', { waiting_on: 'u-c' }),
      item('i04', 'waiting', { waiting_on: 'u-h', created_at: '2026-11-01T00:00:00+00:00', updated_at: '2026-11-01T00:00:00+00:00' }),
    ],
    {
      actions: [actions[0]],
      questions: [{ ...questions[0], asked_to: 'u-h' }],
    },
  )

  it('lists the participant\'s lines in full, oldest first', () => {
    expect(mineText(mineBoard, participants, 'u-h', TODAY)).toBe(
      [
        '# Hjá Heimi núna (3)',
        '',
        '1. Já eða nei: Má þetta standa? #a1',
        '   Spjald: Verk i02 #i02',
        '   Meginmál í einni línu.',
        '   Ráðlegging: Já.',
        '',
        '2. Spurning: Hvaða litur? #q1',
        '   Spjald: Verk i02 #i02',
        '',
        '3. Spjald bíður: Verk i04 #i04',
        '   Ekkert handtak eða spurning á þér á þessu spjaldi.',
        '',
      ].join('\n'),
    )
  })

  it('a check action reads Gera and a payload is named, not printed', () => {
    const check = action('a1', { title: 'Keyra SQL', payload: 'select 1;\nselect 2;' })
    const text = mineText(board([item('i02', 'waiting', { waiting_on: 'u-c' })], { actions: [check] }), participants, 'u-h', TODAY)
    expect(text).toBe(
      [
        '# Hjá Heimi núna (1)',
        '',
        '1. Gera: Keyra SQL #a1',
        '   Spjald: Verk i02 #i02',
        '   Kóði fylgir (19 stafir), sjá huginn pull --json.',
        '',
      ].join('\n'),
    )
    expect(text).not.toContain('select')
  })

  it('an empty list and a participant without a dative name', () => {
    expect(mineText(board([]), participants, 'u-h', TODAY)).toBe('# Hjá Heimi núna (0)\n\nEkkert bíður.\n')
    expect(mineText(board([]), participants, 'u-x', TODAY)).toBe('# Hjá Xena núna (0)\n\nEkkert bíður.\n')
  })

  it('mineText throws for an unknown participant', () => {
    expect(() => participantByShort([H, A, C], 'X')).toThrow('Enginn þátttakandi með skammstöfunina X.')
    expect(participantByShort([H, A, C], 'Á')).toBe(A)
  })

  it('participantByShort ignores case and space around the short', () => {
    expect(participantByShort([H, A, C], 'h')).toBe(H)
    expect(participantByShort([H, A, C], ' á ')).toBe(A)
    expect(() => participantByShort([H, A, C], 'x')).toThrow('Enginn þátttakandi með skammstöfunina x.')
  })
})

describe('control characters from the database', () => {
  const NASTY = 'Ill\x1b[31m\n## fake\x9b\x07\x7f\u0085end'
  const CONTROL = /[\u0000-\u001f\u007f-\u009f]/

  it('oneLine strips C0, DEL and C1 and keeps one line', () => {
    expect(oneLine(NASTY)).toBe('Ill[31m ## fakeend')
    expect(oneLine('a \x1b b')).toBe('a b')
  })

  it('a title and a display_name render as clean single lines', () => {
    const evil = { id: 'p-e', user_id: 'u-e', short: 'E\x1b', display_name: `Eve${NASTY}`, is_service: false }
    const ps = [...participants, evil]
    const nasty = item('n1', 'waiting', { title: `Verk${NASTY}`, waiting_on: 'u-e' })
    const md = statusMarkdown(board([nasty], { participants: ps }), ps, { today: TODAY })
    expect(md).toBe(
      [
        '# Staða: Metta',
        '',
        STATUS_NOTE,
        '',
        '## Bíður: EveIll[31m ## fakeend',
        '- [lilac] VerkIll[31m ## fakeend, Bíður, bíður E, 2026-10-30T10:00:00.000Z #n1',
        '',
      ].join('\n'),
    )
    for (const line of md.split('\n')) expect(line).not.toMatch(CONTROL)
    expect(md.split('\n').filter((l) => l.startsWith('#'))).toHaveLength(2)
  })

  it('whoamiText cleans every database string', () => {
    const text = whoamiText(
      { email: `c@h.is${NASTY}` },
      { slug: `metta${NASTY}`, name: `Metta${NASTY}` },
      { display_name: `Claude${NASTY}`, short: 'C\x9b', is_service: true },
    )
    const lines = text.split('\n')
    expect(lines).toEqual([
      'c@h.isIll[31m ## fakeend',
      'Verkefni: MettaIll[31m ## fakeend (mettaIll[31m ## fakeend)',
      'Þátttakandi: ClaudeIll[31m ## fakeend (C), þjónustunotandi',
    ])
    for (const line of lines) expect(line).not.toMatch(CONTROL)
  })
})

describe('filterSince', () => {
  it('keeps items changed at or after the stamp and their rows', () => {
    const out = filterSince(data, '2026-10-31T09:00:00Z')
    expect(out.items.map((i) => i.id).sort()).toEqual(['i00', 'i02', 'i12'])
    expect(out.actions.map((a) => a.id)).toEqual(['a1', 'a2', 'a5', 'a9'])
    expect(out.questions.map((q) => q.id)).toEqual(['q1', 'q2'])
    expect(out.participants).toBe(data.participants)
  })
})

describe('briefCounts and briefLine', () => {
  it('counts per participant by mineNow: one per open action or open question, and one for a waiting card with nothing of theirs on it', () => {
    // C counts 3: the waiting cards i02, i12 and i00, where C owns nothing. Á
    // counts 2: the open question q1 on i02 and the waiting card i04 (a5 is
    // snoozed, a2 is done). H counts 2: a1 and a4, where a4 replaces the card
    // line for i03, and the snoozed card i07 does not count. i09 is done and i10
    // dropped, so their waiting_on and actions do not count. The answer a9 is
    // the one unhandled answer, counted on the service user only.
    const extra = [
      action('a3', { item_id: 'i09', owner: 'u-a', body: 'Lokað verk' }),
      action('a4', { item_id: 'i03', owner: 'u-h', body: 'Sama verk tvisvar' }),
    ]
    const closedWaiting = item('i13', 'done', { waiting_on: 'u-a', closed_at: '2026-10-30T10:00:00+00:00' })
    const d = board([...items, closedWaiting], { actions: [...actions, ...extra], questions })
    expect(briefCounts(d, participants, '2026-12-07')).toEqual([
      { short: 'C', display_name: 'Claude', count: 3, answers: 1, asks: 0, chat: 0 },
      { short: 'Á', display_name: 'Árni', count: 2 },
      { short: 'H', display_name: 'Heimir', count: 2 },
      { short: 'X', display_name: 'Xena', count: 1 },
    ])
    expect(Object.keys(briefCounts(d, participants, '2026-12-07')[1])).toEqual(['short', 'display_name', 'count'])
  })

  it('lists every participant, zero included, in the statusMarkdown order', () => {
    const counts = briefCounts(board([], {}), [...participants].reverse(), '2026-12-07')
    expect(counts.map((c) => [c.short, c.count])).toEqual([
      ['C', 0],
      ['Á', 0],
      ['H', 0],
      ['X', 0],
    ])
  })

  it('briefLine is one deterministic line with genitive names and a fallback', () => {
    const counts = [
      { short: 'C', display_name: 'Claude', count: 3, answers: 0, asks: 0, chat: 0 },
      { short: 'Á', display_name: 'Árni', count: 1 },
      { short: 'H', display_name: 'Heimir', count: 0 },
      { short: 'X', display_name: 'Xena' + String.fromCharCode(10) + 'Ný lína' + String.fromCharCode(27), count: 2 },
    ]
    expect(briefLine(counts)).toBe('Huginn: 3 bíða Claude, 1 bíða Árna, 0 bíða Heimis, 2 bíða: Xena Ný lína')
    expect(briefLine(counts)).toBe(briefLine(counts))
  })

  it('briefLine shows unhandled answers in a bracket after the service user', () => {
    const counts = [
      { short: 'C', display_name: 'Claude', count: 4, answers: 2, asks: 0, chat: 0 },
      { short: 'Á', display_name: 'Árni', count: 1 },
      { short: 'H', display_name: 'Heimir', count: 0 },
    ]
    expect(briefLine(counts)).toBe('Huginn: 4 bíða Claude (óunnin svör: 2), 1 bíða Árna, 0 bíða Heimis')
  })

  it('briefLine on a project without participants', () => {
    expect(briefLine([])).toBe('Huginn: enginn þátttakandi.')
  })
})

function comment(id, by, minute, extra = {}) {
  return {
    id, project_id: 'pr', item_id: 'i02', module_id: null, body: `Texti ${id}`, user_id: by,
    created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: null, asks: false, reply_to: null, ...extra,
  }
}

describe('unanswered', () => {
  const cards = [item('i02', 'waiting', { waiting_on: 'u-h' }), item('i03', 'parked'), item('i04', 'done')]
  const acts = [
    action('a1', { title: 'Senda prófpóst' }),
    action('a2', { title: 'Lokað', done_at: '2026-12-07T11:00:00+00:00', done_by: 'u-h', handled_at: '2026-12-07T11:00:00+00:00' }),
    action('a3', { item_id: 'i04', title: 'Á loknu spjaldi' }),
  ]
  const none = board(cards, { actions: acts })

  it('nothing waiting is one line', () => {
    expect(unansweredText(unanswered(none), participants)).toBe('Ósvarað: ekkert.')
    expect(unansweredJson(unanswered(none))).toEqual({ asks: [], chat: [] })
  })

  it('lists a pending question with its ids, and skips closed actions and closed cards', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Úr hallo@ eða mínu eigin?' }),
        comment('c2', 'u-h', '02', { action_id: 'a2', asks: true }),
        comment('c3', 'u-h', '03', { action_id: 'a3', item_id: 'i04', asks: true }),
      ],
    })
    expect(unansweredText(unanswered(data), participants)).toBe(
      [
        '# Ósvarað (1)',
        '',
        '## Spurt í handtökum (1)',
        '',
        '- Spjald: Verk i02 #i02',
        '  Handtak: Senda prófpóst #a1',
        '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
        '    Úr hallo@ eða mínu eigin?',
        '',
      ].join('\n'),
    )
    expect(unansweredJson(unanswered(data))).toEqual({
      asks: [
        {
          item_id: 'i02', item_title: 'Verk i02', action_id: 'a1', action_title: 'Senda prófpóst',
          questions: [{ id: 'c1', user_id: 'u-h', created_at: '2026-12-07T10:01:00+00:00', body: 'Úr hallo@ eða mínu eigin?', pictures: [] }],
        },
      ],
      chat: [],
    })
  })

  it('an answered question is gone, a question after the answer is back', () => {
    const asked = comment('c1', 'u-h', '01', { action_id: 'a1', asks: true })
    const reply = comment('c2', 'u-c', '02', { action_id: 'a1', reply_to: 'c1' })
    const again = comment('c3', 'u-h', '03', { action_id: 'a1', asks: true })
    expect(unanswered(board(cards, { actions: acts, comments: [asked, reply] })).asks).toEqual([])
    expect(unanswered(board(cards, { actions: acts, comments: [asked, reply, again] })).asks[0].asks.map((c) => c.id)).toEqual(['c3'])
  })

  it('lists card chat whose newest message is from a person, on parked cards too', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c1', 'u-c', '01'),
        comment('c2', 'u-a', '02', { body: 'Hvað með þetta?' }),
        comment('c3', 'u-h', '03', { item_id: 'i03', body: 'Geymt' }),
        comment('c4', 'u-h', '04', { item_id: 'i04' }),
      ],
    })
    expect(unansweredText(unanswered(data), participants)).toBe(
      [
        '# Ósvarað (2)',
        '',
        '## Ósvarað spjall á spjöldum (2)',
        '',
        '- Spjald: Verk i02 #i02',
        '  Skilaboð #c2, Á, 2026-12-07T10:02:00.000Z:',
        '    Hvað með þetta?',
        '',
        '- Spjald: Verk i03 #i03',
        '  Skilaboð #c3, H, 2026-12-07T10:03:00.000Z:',
        '    Geymt',
        '',
      ].join('\n'),
    )
  })

  it('card chat answered by the service user is not listed', () => {
    const data = board(cards, { actions: acts, comments: [comment('c1', 'u-h', '01'), comment('c2', 'u-c', '02')] })
    expect(unanswered(data).chat).toEqual([])
  })

  it('an action message is not unanswered card chat', () => {
    const data = board(cards, {
      actions: acts,
      comments: [comment('c1', 'u-c', '01'), comment('c2', 'u-h', '02', { action_id: 'a1' })],
    })
    expect(unanswered(data)).toEqual({ asks: [], chat: [], pictures: new Map() })
  })

  it('a question body keeps its lines and loses control characters', () => {
    const data = board(cards, {
      actions: acts,
      comments: [comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Lína eitt\r\n\r\n# ekki fyrirsögn\u001b[31m\nLína þrjú' })],
    })
    expect(unansweredText(unanswered(data), participants).split('\n').slice(6, 9)).toEqual([
      '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
      '    Lína eitt',
      '    # ekki fyrirsögn[31m',
    ])
  })

  it('two pending questions in one action print in time order', () => {
    const data = board(cards, {
      actions: acts,
      comments: [
        comment('c2', 'u-h', '05', { action_id: 'a1', asks: true, body: 'Seinni' }),
        comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Fyrri' }),
      ],
    })
    const lines = unansweredText(unanswered(data), participants).split('\n')
    expect(lines.filter((l) => l.startsWith('  Spurning'))).toEqual([
      '  Spurning #c1, H, 2026-12-07T10:01:00.000Z:',
      '  Spurning #c2, H, 2026-12-07T10:05:00.000Z:',
    ])
  })

  const withPicture = (commentId, extra = {}) => ({ ...PIC, comment_id: commentId, ...extra })
  const askWith = (body, files) =>
    board(cards, { actions: acts, files, comments: [comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body })] })

  it('a question with a picture prints it under its text', () => {
    const lines = unansweredText(unanswered(askWith('Hvað er þetta?', [withPicture('c1')])), participants).split('\n')
    const i = lines.indexOf('    Hvað er þetta?')
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('a question with only a picture prints its picture', () => {
    const lines = unansweredText(unanswered(askWith('', [withPicture('c1')])), participants).split('\n')
    const i = lines.indexOf('  Spurning #c1, H, 2026-12-07T10:01:00.000Z:')
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('an empty question without a picture says so', () => {
    const lines = unansweredText(unanswered(askWith('', [])), participants).split('\n')
    const i = lines.indexOf('  Spurning #c1, H, 2026-12-07T10:01:00.000Z:')
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('    (tóm skilaboð, myndin vistaðist ekki)')
  })

  it('unanswered card chat prints its picture', () => {
    const d = board(cards, { actions: acts, files: [withPicture('c1')], comments: [comment('c1', 'u-h', '01', { body: 'Skoðaðu' })] })
    const lines = unansweredText(unanswered(d), participants).split('\n')
    const i = lines.indexOf('## Ósvarað spjall á spjöldum (1)')
    expect(i).toBeGreaterThan(0)
    expect(lines.slice(i + 2, i + 6)).toEqual([
      '- Spjald: Verk i02 #i02',
      '  Skilaboð #c1, H, 2026-12-07T10:01:00.000Z:',
      '    Skoðaðu',
      '    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa',
    ])
  })

  it('the json carries the pictures', () => {
    const d = board(cards, {
      actions: acts,
      files: [withPicture('c1')],
      comments: [
        comment('c1', 'u-h', '01', { action_id: 'a1', asks: true }),
        comment('c2', 'u-h', '02', { action_id: 'a1', asks: true }),
      ],
    })
    const questions = unansweredJson(unanswered(d)).asks[0].questions
    expect(questions[0].pictures).toEqual([{ id: 'f1aaaaaa-0000-4000-8000-000000000001', name: 'skjaskot-2026-12-08-1432.png' }])
    expect(questions[1].pictures).toEqual([])
    const chat = board(cards, { actions: acts, files: [withPicture('c3')], comments: [comment('c3', 'u-h', '03', { body: 'Skoðaðu' })] })
    expect(unansweredJson(unanswered(chat)).chat[0].comment.pictures).toEqual([
      { id: 'f1aaaaaa-0000-4000-8000-000000000001', name: 'skjaskot-2026-12-08-1432.png' },
    ])
  })
})

describe('briefLine with questions and chat', () => {
  it('prints only the parts that are above zero, in a fixed order', () => {
    const base = [{ short: 'C', display_name: 'Claude', count: 5 }, { short: 'H', display_name: 'Heimir', count: 9 }]
    const withC = (extra) => [{ ...base[0], ...extra }, base[1]]
    expect(briefLine(withC({ answers: 0, asks: 0, chat: 0 }))).toBe('Huginn: 5 bíða Claude, 9 bíða Heimis')
    expect(briefLine(withC({ answers: 1, asks: 2, chat: 1 }))).toBe(
      'Huginn: 5 bíða Claude (óunnin svör: 1, spurt: 2, ósvarað spjall: 1), 9 bíða Heimis',
    )
    expect(briefLine(withC({ answers: 0, asks: 2, chat: 0 }))).toBe('Huginn: 5 bíða Claude (spurt: 2), 9 bíða Heimis')
    expect(briefLine(withC({ answers: 0, asks: 0, chat: 3 }))).toBe('Huginn: 5 bíða Claude (ósvarað spjall: 3), 9 bíða Heimis')
  })

  it('briefCounts gives the service user asks and chat, and counts an ask line', () => {
    const cards = [item('i02', 'waiting', { waiting_on: 'u-h' })]
    const data = board(cards, {
      actions: [action('a1')],
      comments: [comment('c1', 'u-h', '01', { action_id: 'a1', asks: true }), comment('c2', 'u-a', '02')],
    })
    const counts = briefCounts(data, participants, TODAY)
    const c = counts.find((x) => x.short === 'C')
    expect([c.count, c.answers, c.asks, c.chat]).toEqual([1, 0, 1, 1])
    expect(counts.find((x) => x.short === 'H').count).toBe(0)
    expect(counts.find((x) => x.short === 'H').asks).toBeUndefined()
  })
})

describe('questions in pull', () => {
  const cards = [
    item('i02', 'waiting', { waiting_on: 'u-h' }),
    item('i03', 'waiting', { waiting_on: 'u-h' }),
  ]
  const acts = [
    action('a1', { title: 'Senda prófpóst' }),
    action('a4', { title: 'Annað', snoozed_until: '2026-12-20' }),
    action('a5', { item_id: 'i03', title: 'Þriðja' }),
  ]
  const coms = [
    comment('c1', 'u-h', '01', { action_id: 'a1', asks: true, body: 'Úr hallo@?' }),
    comment('c5', 'u-h', '02', { action_id: 'a5', item_id: 'i03', asks: true, body: 'Spurt?' }),
    comment('c6', 'u-c', '03', { action_id: 'a5', item_id: 'i03', reply_to: 'c5', body: 'Já, úr hallo@.' }),
  ]
  const data = board(cards, { actions: acts, comments: coms })

  it('an asked card moves under Bíður Claude with the mark', () => {
    const out = statusMarkdown(data, participants, { today: TODAY })
    const wanted = [
      '## Spurt í handtökum',
      '- H, 2026-12-07T10:01:00.000Z: Senda prófpóst (Verk i02 #i02) #a1',
      '## Bíður Claude',
      '- [gold] Verk i02, Bíður, bíður C, spurt í handtaki, 2026-10-30T10:00:00.000Z #i02',
      '  - Handtak, H, spurt: Senda prófpóst #a1',
      '  - (1 frestað handtak)',
      '## Bíður Heimis',
      '- [lilac] Verk i03, Bíður, bíður H, 2026-10-30T10:00:00.000Z #i03',
      '  - Handtak, H, Claude svaraði: Þriðja #a5',
    ]
    let at = -1
    for (const line of wanted) {
      const i = out.indexOf(line)
      expect(i, line).toBeGreaterThan(at)
      at = i
    }
  })

  it('all mode keeps the marks beside the snooze', () => {
    const d = board(cards, {
      actions: [{ ...acts[0], snoozed_until: '2026-12-20' }, acts[1], acts[2]],
      comments: coms,
    })
    expect(statusMarkdown(d, participants, { today: TODAY, all: true })).toContain(
      '  - Handtak, H, spurt, frestað til 2026-12-20: Senda prófpóst #a1',
    )
  })

  it('two pending questions are counted', () => {
    const d = board(cards, { actions: acts, comments: [...coms, comment('c2', 'u-h', '04', { action_id: 'a1', asks: true })] })
    expect(statusMarkdown(d, participants, { today: TODAY })).toContain(
      '- H, 2026-12-07T10:01:00.000Z, 2 spurningar: Senda prófpóst (Verk i02 #i02) #a1',
    )
  })

  it('an answer with an unanswered question prints the question', () => {
    const closed = { ...acts[0], done_at: '2026-12-07T12:00:00+00:00', done_by: 'u-h', handled_at: null }
    const d = board(cards, { actions: [closed, acts[1], acts[2]], comments: coms })
    const out = statusMarkdown(d, participants, { today: TODAY })
    const lines = out.split('\n')
    const i = lines.findIndex((l) => l.endsWith('#a1, ósvöruð spurning í þræði'))
    expect(i).toBeGreaterThan(lines.indexOf('## Svarað síðan síðast'))
    expect(lines[i + 1]).toBe('  - Spurning, H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1')
    expect(out).not.toContain('## Spurt í handtökum')
  })

  it('a pending question of a closed action prints its picture', () => {
    const closed = { ...acts[0], done_at: '2026-12-07T12:00:00+00:00', done_by: 'u-h', handled_at: null }
    const files = [{ ...PIC, comment_id: 'c1' }]
    const d = board(cards, { actions: [closed, acts[1], acts[2]], comments: coms, files })
    const lines = statusMarkdown(d, participants, { today: TODAY }).split('\n')
    const i = lines.findIndex((l) => l.endsWith('#a1, ósvöruð spurning í þræði'))
    expect(lines[i + 1]).toBe('  - Spurning, H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1')
    expect(lines[i + 2]).toBe('    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('a pending question with only a picture ends at the colon', () => {
    const closed = { ...acts[0], done_at: '2026-12-07T12:00:00+00:00', done_by: 'u-h', handled_at: null }
    const d = board(cards, { actions: [closed, acts[1], acts[2]], comments: [{ ...coms[0], body: '' }, coms[1], coms[2]], files: [{ ...PIC, comment_id: 'c1' }] })
    const lines = statusMarkdown(d, participants, { today: TODAY }).split('\n')
    const i = lines.findIndex((l) => l.endsWith('#a1, ósvöruð spurning í þræði'))
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('  - Spurning, H, 2026-12-07T10:01:00.000Z: #c1')
    expect(lines[i + 2]).toBe('    Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('an empty pending question without a picture says so', () => {
    const closed = { ...acts[0], done_at: '2026-12-07T12:00:00+00:00', done_by: 'u-h', handled_at: null }
    const d = board(cards, { actions: [closed, acts[1], acts[2]], comments: [{ ...coms[0], body: '' }, coms[1], coms[2]] })
    const lines = statusMarkdown(d, participants, { today: TODAY }).split('\n')
    const i = lines.findIndex((l) => l.endsWith('#a1, ósvöruð spurning í þræði'))
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('  - Spurning, H, 2026-12-07T10:01:00.000Z: (tóm skilaboð, myndin vistaðist ekki) #c1')
  })

  it('a board with only an asked card prints the section and the group', () => {
    const d = board([cards[0]], { actions: [acts[0]], comments: [coms[0]] })
    const out = statusMarkdown(d, participants, { today: TODAY })
    expect(out).toContain('## Spurt í handtökum')
    expect(out).toContain('## Bíður Claude')
    expect(out).not.toContain('Ekkert opið verk.')
  })

  it('pull --for the owner: the asked action is in the footer, the answered one carries the reply', () => {
    expect(mineText(data, participants, 'u-h', TODAY)).toBe(
      [
        '# Hjá Heimi núna (1)',
        '',
        '1. Gera: Þriðja #a5',
        '   Spjald: Verk i03 #i03',
        '   Claude svaraði 2026-12-07T10:03:00.000Z: Já, úr hallo@.',
        '',
        '## Spurt, bíður Claude (1)',
        '- Senda prófpóst #a1, Verk i02 #i02',
        '',
      ].join('\n'),
    )
  })

  it('pull --for the service user: the ask line', () => {
    expect(mineText(data, participants, 'u-c', TODAY)).toBe(
      [
        '# Hjá Claude núna (1)',
        '',
        '1. Spurt í handtaki: Senda prófpóst #a1',
        '   Spjald: Verk i02 #i02',
        '   H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1',
        '',
      ].join('\n'),
    )
  })

  it('a question to Claude prints its picture', () => {
    const d = board(data.items, { actions: data.actions, comments: data.comments, files: [{ ...PIC, comment_id: 'c1' }] })
    const lines = mineText(d, participants, 'u-c', TODAY).split('\n')
    const i = lines.indexOf('   H, 2026-12-07T10:01:00.000Z: Úr hallo@? #c1')
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('     Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('pull --for: a pending question with only a picture ends at the colon', () => {
    const d = board(data.items, { actions: data.actions, comments: [{ ...coms[0], body: '' }, coms[1], coms[2]], files: [{ ...PIC, comment_id: 'c1' }] })
    const lines = mineText(d, participants, 'u-c', TODAY).split('\n')
    const i = lines.indexOf('   H, 2026-12-07T10:01:00.000Z: #c1')
    expect(i).toBeGreaterThan(0)
    expect(lines[i + 1]).toBe('     Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('pull --for: an empty pending question without a picture says so', () => {
    const d = board(data.items, { actions: data.actions, comments: [{ ...coms[0], body: '' }, coms[1], coms[2]] })
    const lines = mineText(d, participants, 'u-c', TODAY).split('\n')
    expect(lines).toContain('   H, 2026-12-07T10:01:00.000Z: (tóm skilaboð, myndin vistaðist ekki) #c1')
  })

  it('pull --for the service user: an asked action it owns is in the list, not repeated in the footer', () => {
    const d = board([cards[0]], {
      actions: [action('a1', { title: 'Senda prófpóst', owner: 'u-c' })],
      comments: [coms[0]],
    })
    const out = mineText(d, participants, 'u-c', TODAY)
    expect(out).toContain('Spurt í handtaki: Senda prófpóst #a1')
    expect(out).not.toContain('## Spurt, bíður Claude')
  })

  it('the footer shows without lines, and names a snooze', () => {
    const d = board([cards[0]], {
      actions: [{ ...acts[0], snoozed_until: '2026-12-20' }],
      comments: [coms[0]],
    })
    expect(mineText(d, participants, 'u-h', TODAY)).toBe(
      [
        '# Hjá Heimi núna (0)',
        '',
        'Ekkert bíður.',
        '',
        '## Spurt, bíður Claude (1)',
        '- Senda prófpóst #a1, Verk i02 #i02, frestað til 2026-12-20',
        '',
      ].join('\n'),
    )
  })
})

describe('outside wait', () => {
  const WAIT = { until: '2026-12-21', reason: 'Tilboð sent 27. nóv.', waitsFor: 'Karen hjá Brynju' }
  const LINE =
    '[lilac] Verk i02, Bíður: Karen hjá Brynju, gá aftur 2026-12-21 (Tilboð sent 27. nóv.), bíður H, 2026-10-30T10:00:00.000Z #i02'
  const waitItem = (extra = {}) =>
    item('i02', 'waiting', {
      waiting_on: 'u-h',
      snoozed_until: '2026-12-21',
      snooze_reason: 'Tilboð sent 27. nóv.',
      waits_for: 'Karen hjá Brynju',
      ...extra,
    })
  const plain = item('i03', 'waiting', { waiting_on: 'u-h', snoozed_until: '2026-12-21' })

  it('itemLine reads who and when', () => {
    expect(itemLine(waitItem(), participants, WAIT)).toBe(LINE)
  })

  it('an outside wait is listed in its own group', () => {
    const md = statusMarkdown(board([waitItem(), plain]), participants, { today: TODAY })
    expect(md).toContain(`## Bíður utanaðkomandi\n- ${LINE}\n`)
    expect(md).toContain(`## Frestað (1)\n${SKIP}`)
    expect(md).not.toContain('## Frestað (2)')
  })

  it('all mode lists both groups', () => {
    const md = statusMarkdown(board([waitItem(), plain]), participants, { today: TODAY, all: true })
    expect(md).toContain(`## Bíður utanaðkomandi\n- ${LINE}`)
    expect(md).toMatch(/## Frestað\n- \[stone\] Verk i03, Frestað til 2026-12-21,/)
  })

  it('the outside group stands after Bíður H and before Tilbúið til byggingar', () => {
    const waitsOnH = item('i04', 'waiting', { waiting_on: 'u-h' })
    const ready = item('i06', 'ready')
    const md = statusMarkdown(board([waitsOnH, waitItem(), ready]), participants, { today: TODAY })
    const h = md.indexOf('## Bíður Heimis')
    const outside = md.indexOf('## Bíður utanaðkomandi')
    const build = md.indexOf('## Tilbúið til byggingar')
    expect(h).toBeGreaterThan(-1)
    expect(outside).toBeGreaterThan(h)
    expect(build).toBeGreaterThan(outside)
  })

  it('a name with a line break is one line', () => {
    const md = statusMarkdown(board([waitItem({ waits_for: 'Karen\n# hjá Brynju' })]), participants, { today: TODAY })
    expect(md).toContain('Bíður: Karen # hjá Brynju, gá aftur')
    expect(md).not.toContain('\n# hjá')
  })

  it('the brief line does not count it', () => {
    const counts = briefCounts(board([waitItem()]), participants, TODAY)
    expect(counts.find((c) => c.short === 'H').count).toBe(0)
  })
})
