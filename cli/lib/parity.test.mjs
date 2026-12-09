import { describe, it, expect } from 'vitest'
import * as web from '../../src/vinnubord/lib/status.ts'
import * as webWindow from '../../src/vinnubord/lib/boardWindow.ts'
import { CLOSED_HISTORY_DAYS, EVENTS_LIMIT } from './client.mjs'
import { CLOSED_LINGER_DAYS, STATUS_NAMES, isOnBoard, isOpen, toneOf } from './status.mjs'
import * as webSnooze from '../../src/vinnubord/lib/snooze.ts'
import * as webMine from '../../src/vinnubord/lib/mine.ts'
import * as webActions from '../../src/vinnubord/lib/actions.ts'
import * as cliSnooze from './snooze.mjs'
import * as cliMine from './mine.mjs'
import * as cliActions from './actions.mjs'
import * as webThread from '../../src/vinnubord/lib/thread.ts'
import * as cliThread from './thread.mjs'
import * as webFiles from '../../src/vinnubord/lib/files.ts'
import * as cliFiles from './files.mjs'
import { readFileSync } from 'node:fs'
import * as webOrder from '../../src/vinnubord/lib/planOrder.ts'
import * as cliOrder from './planOrder.mjs'
import * as webUpload from '../../src/vinnubord/lib/upload.ts'
import * as webTags from '../../src/vinnubord/lib/tags.ts'
import * as webCards from '../../src/vinnubord/lib/cards.ts'
import * as webPlacement from '../../src/vinnubord/lib/placement.ts'
import * as webZones from '../../src/vinnubord/lib/zones.ts'
import * as webPaging from '../../src/vinnubord/lib/paging.ts'
import * as cliPaging from './paging.mjs'
import {
  BOARD_SIZES,
  CARD_STAMP_DAYS,
  CSS_TOKENS,
  MAX_NAME_LENGTH,
  MAX_UPLOAD_BYTES,
  NEW_CARD_GAP,
  NOTE_MAX,
  TAG_MAX,
  estimateCardHeight,
  itemInZone,
  normalizeNote,
  normalizeTag,
  placeNewCard,
  storageSafeName,
  validateUpload,
} from './write.mjs'

// The CLI copies a few helpers from src/vinnubord/lib/status.ts and the board
// window constants from boardWindow.ts, because plain node cannot import the
// TypeScript source (ruling R3). These tests keep the copies in step with the web.

const STATUSES = ['new', 'waiting', 'ready', 'building', 'parked', 'done', 'dropped']
const participants = [
  { id: 'p-c', user_id: 'u-c', short: 'C', display_name: 'Claude', is_service: true },
  { id: 'p-h', user_id: 'u-h', short: 'H', display_name: 'Heimir', is_service: false },
]
const WAITING_ON = [null, 'u-c', 'u-h', 'u-unknown']

describe('status parity with the web', () => {
  it('STATUS_NAMES agree', () => {
    expect(STATUS_NAMES).toEqual(web.STATUS_NAMES)
  })

  it('isOpen and isOnBoard agree for every status and closed_at', () => {
    const now = Date.parse('2026-11-04T12:00:00Z')
    const closedAts = [null, new Date(now - 2 * 86_400_000).toISOString(), new Date(now - 4 * 86_400_000).toISOString()]
    for (const status of STATUSES) {
      expect(isOpen({ status }), status).toBe(web.isOpen({ status }))
      for (const closed_at of closedAts) {
        expect(isOnBoard({ status, closed_at }, now), `${status} ${closed_at}`).toBe(web.isOnBoard({ status, closed_at }, now))
      }
    }
    expect(CLOSED_LINGER_DAYS).toBe(web.CLOSED_LINGER_DAYS)
  })

  it('toneOf matches itemTone seen by no particular viewer', () => {
    for (const status of STATUSES) {
      for (const waiting_on of WAITING_ON) {
        const item = { id: 'i', status, waiting_on }
        expect(toneOf(item, participants), `${status} ${waiting_on}`).toBe(web.itemTone(item, '', participants, { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map(), asked: new Set() }))
      }
    }
  })

  it('toneOf is gold for an asked open item that is not snoozed, in the CLI and on the web', () => {
    const asked = new Set(['i'])
    for (const status of STATUSES.filter((s) => isOpen({ status: s }) && s !== 'parked')) {
      for (const waiting_on of WAITING_ON) {
        const item = { id: 'i', status, waiting_on }
        const label = `${status} ${waiting_on}`
        expect(toneOf(item, participants, null, asked), label).toBe('gold')
        expect(web.itemTone(item, '', participants, { today: '', mine: new Set(), mineCount: new Map(), snoozed: new Map(), asked }), label).toBe('gold')
      }
    }
  })

  it('toneOf is stone for a snoozed open item, in the CLI and on the web', () => {
    const snoozed = new Map([['i', { until: '2026-12-20', reason: null }]])
    for (const status of STATUSES.filter((s) => isOpen({ status: s }))) {
      for (const waiting_on of WAITING_ON) {
        const item = { id: 'i', status, waiting_on }
        const label = `${status} ${waiting_on}`
        expect(toneOf(item, participants, snoozed), label).toBe('stone')
        expect(web.itemTone(item, '', participants, { today: '', mine: new Set(), mineCount: new Map(), snoozed, asked: new Set() }), label).toBe('stone')
      }
    }
  })

  it('toneOf is lilac for a card that waits on an outsider, stone when parked, in the CLI and on the web', () => {
    const snoozed = new Map([['i', { until: '2026-12-20', reason: null, waitsFor: 'Karen' }]])
    for (const status of STATUSES.filter((s) => isOpen({ status: s }))) {
      for (const waiting_on of WAITING_ON) {
        const item = { id: 'i', status, waiting_on }
        const label = `${status} ${waiting_on}`
        const want = status === 'parked' ? 'stone' : 'lilac'
        expect(toneOf(item, participants, snoozed), label).toBe(want)
        expect(web.itemTone(item, '', participants, { today: '', mine: new Set(), mineCount: new Map(), snoozed, asked: new Set() }), label).toBe(want)
      }
    }
  })
})

describe('snooze, mine and action parts parity with the web', () => {
  const TODAY = '2026-12-07'
  const ME = 'u-me'
  const OTHER = 'u-other'
  const C = 'u-c'
  const PEOPLE = [{ user_id: C, is_service: true }, { user_id: ME, is_service: false }, { user_id: OTHER, is_service: false }]
  const DAYS = ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2027-01-07', null]

  it('the constants agree', () => {
    expect(cliSnooze.SNOOZE_BACK_DAYS).toBe(webSnooze.SNOOZE_BACK_DAYS)
    expect(cliSnooze.WAITS_FOR_MAX).toBe(webSnooze.WAITS_FOR_MAX)
    expect(cliActions.ACTION_TITLE_MAX).toBe(webActions.ACTION_TITLE_MAX)
    expect(cliActions.ACTION_TITLE_CLIP).toBe(webActions.ACTION_TITLE_CLIP)
  })

  it('dayOf, isSnoozed, isBack and snoozeDay agree', () => {
    for (const now of [0, Date.parse('2026-12-07T23:59:59Z'), Date.parse('2027-01-01T00:00:00Z')]) {
      expect(cliSnooze.dayOf(now)).toBe(webSnooze.dayOf(now))
    }
    for (const day of DAYS) {
      expect(cliSnooze.isSnoozed(day, TODAY), String(day)).toBe(webSnooze.isSnoozed(day, TODAY))
      expect(cliSnooze.isBack(day, TODAY), String(day)).toBe(webSnooze.isBack(day, TODAY))
      if (day !== null) expect(cliSnooze.snoozeDay(day), day).toBe(webSnooze.snoozeDay(day))
    }
  })

  const act = (id, owner, extra = {}) => ({
    id, item_id: 'i', owner, body: 'verk', title: null, advice: null, done_at: null,
    snoozed_until: null, snooze_reason: null, created_at: `2026-12-0${id.length}T10:00:00Z`, ...extra,
  })
  const ACTION_SETS = {
    none: [],
    'ME open': [act('a1', ME)],
    'ME snoozed': [act('a1', ME, { snoozed_until: '2026-12-10', snooze_reason: 'bíða' })],
    'ME snoozed, OTHER open': [act('a1', ME, { snoozed_until: '2026-12-10' }), act('a22', OTHER)],
    'ME open, ME open': [act('a1', ME), act('a22', ME)],
    'ME snoozed, ME done': [act('a1', ME, { snoozed_until: '2026-12-10' }), act('a22', ME, { done_at: '2026-12-06T10:00:00Z' })],
  }
  const cm = (id, user_id, minute, extra = {}) => ({
    id, user_id, item_id: 'i', created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: 'a1', asks: false, reply_to: null, ...extra,
  })
  const COMMENT_SETS = {
    none: [],
    asked: [cm('c1', ME, '01', { asks: true })],
    answered: [cm('c1', ME, '01', { asks: true }), cm('c2', C, '02', { reply_to: 'c1' })],
    'two answered': [
      cm('c1', ME, '01', { asks: true }), cm('c2', C, '09', { reply_to: 'c1' }),
      cm('c3', ME, '01', { asks: true, action_id: 'a22' }), cm('c4', C, '05', { reply_to: 'c3', action_id: 'a22' }),
    ],
  }
  const boards = []
  for (const status of ['waiting', 'building', 'parked', 'done'])
    for (const waiting_on of [ME, OTHER])
      for (const snoozed_until of [null, '2026-12-20'])
        for (const waits_for of [null, 'Karen hjá Brynju'])
        for (const [setName, actions] of Object.entries(ACTION_SETS))
          for (const asked of [false, true])
          for (const [threadName, comments] of Object.entries(COMMENT_SETS)) {
            const item = {
              id: 'i', status, waiting_on, snoozed_until, snooze_reason: snoozed_until ? 'seinna' : null, waits_for,
              created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
            }
            const questions = asked ? [{ id: 'q1', item_id: 'i', asked_to: ME, answer: null, created_at: '2026-12-02T10:00:00Z' }] : []
            boards.push({ label: `${status} ${waiting_on} ${snoozed_until} ${waits_for} ${setName} ${asked} ${threadName}`, board: { items: [item], actions, questions, comments, participants: PEOPLE } })
          }

  const ids = (lines) => lines.map((l) => ({ kind: l.kind, id: l.kind === 'action' || l.kind === 'ask' ? l.action.id : l.kind === 'question' ? l.question.id : l.item.id,
    at: l.at,
    reply: l.kind === 'action' ? (l.reply?.id ?? null) : null,
    asks: l.kind === 'ask' ? l.asks.map((c) => c.id) : null,
  }))
  const flat = (t) => ({
    mine: [...t.mine].sort(),
    mineCount: [...t.mineCount.entries()].sort(),
    snoozed: [...t.snoozed.entries()].sort(),
    asked: [...t.asked].sort(),
  })

  it('itemSnooze, mineNow and boardToday agree on every board and viewer', () => {
    expect(boards.length).toBe(1536)
    for (const { label, board } of boards) {
      expect(cliSnooze.itemSnooze(board.items[0], board.actions, board.questions, TODAY), label).toEqual(
        webSnooze.itemSnooze(board.items[0], board.actions, board.questions, TODAY),
      )
      for (const viewer of [ME, OTHER, C]) {
        const l = `${label} ${viewer}`
        expect(ids(cliMine.mineNow(board, viewer, TODAY)), l).toEqual(ids(webMine.mineNow(board, viewer, TODAY)))
        expect(flat(cliMine.boardToday(board, viewer, TODAY)), l).toEqual(flat(webMine.boardToday(board, viewer, TODAY)))
        expect(cliMine.boardToday(board, viewer, TODAY).today).toBe(TODAY)
        expect(cliMine.mineAsked(board, viewer).map((x) => x.action.id), l).toEqual(webMine.mineAsked(board, viewer).map((x) => x.action.id))
      }
    }
    expect(cliMine.NO_TODAY).toEqual(webMine.NO_TODAY)
  })

  it('a card line reads updated_at, then created_at', () => {
    for (const updated_at of ['2026-12-03T10:00:00Z', '', null, undefined]) {
      const board = {
        items: [{
          id: 'i', status: 'waiting', waiting_on: ME, snoozed_until: null, snooze_reason: null, waits_for: null,
          created_at: '2026-12-01T10:00:00Z', updated_at,
        }],
        actions: [], questions: [], comments: [], participants: PEOPLE,
      }
      const cli = cliMine.mineNow(board, ME, TODAY)[0].at
      expect(cli, String(updated_at)).toBe(webMine.mineNow(board, ME, TODAY)[0].at)
      expect(cli, String(updated_at)).toBe(updated_at || '2026-12-01T10:00:00Z')
    }
  })

  it('actionParts agrees on the bodies of actions.test.ts', () => {
    const long = 'a'.repeat(121)
    const cases = [
      { title: 'T', body: 'meginmál', advice: 'ráð' },
      { title: null, body: 'Senda prófpóst\n\nClaude þarf eitt eintak.\nÍ tveimur línum.\n\nRáðlegging: Gerðu þetta fyrst.', advice: null },
      {
        title: null,
        body: 'Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í lykilorðastjóra og segja Árna frá.',
        advice: null,
      },
      { title: null, body: `${long}\n\nmeira`, advice: null },
      { title: null, body: 'Fyrirsögn\r\n\r\nTexti', advice: null },
      { title: 'T', body: 'x\n\nRáðlegging: gamalt', advice: 'nýtt' },
    ]
    for (const c of cases) expect(cliActions.actionParts(c), c.body).toEqual(webActions.actionParts(c))
  })
})

describe('thread parity with the web', () => {
  const C = 'u-c'
  const H = 'u-h'
  const m = (id, user_id, minute, extra = {}) => ({
    id, user_id, created_at: `2026-12-07T10:${minute}:00+00:00`, action_id: 'a', asks: false, reply_to: null, ...extra,
  })
  const THREADS = {
    empty: [],
    note: [m('c1', H, '01')],
    ask: [m('c1', H, '01', { asks: true })],
    'ask, reply': [m('c1', H, '01', { asks: true }), m('c2', C, '02', { reply_to: 'c1' })],
    'ask, ask, reply to first': [m('c1', H, '01', { asks: true }), m('c2', H, '02', { asks: true }), m('c3', C, '03', { reply_to: 'c1' })],
    'ask, ask, reply to second': [m('c1', H, '01', { asks: true }), m('c2', H, '02', { asks: true }), m('c3', C, '03', { reply_to: 'c2' })],
    'ask, bare reply, ask': [m('c1', H, '01', { asks: true }), m('c2', C, '02'), m('c3', H, '03', { asks: true })],
    'service asks': [m('c1', C, '01', { asks: true })],
    'reply only': [m('c1', C, '01')],
  }
  const ACTIONS = [
    { done_at: null, reopened_at: null },
    { done_at: '2026-12-07T11:00:00+00:00', reopened_at: null },
    { done_at: null, reopened_at: '2026-12-07T10:01:30+00:00' },
  ]

  it('THREAD_MAX and serviceIdOf agree', () => {
    expect(cliThread.THREAD_MAX).toBe(webThread.THREAD_MAX)
    for (const list of [[], [{ user_id: H, is_service: false }], [{ user_id: H, is_service: false }, { user_id: C, is_service: true }]])
      expect(cliThread.serviceIdOf(list)).toBe(webThread.serviceIdOf(list))
  })

  it('threadsByAction, pendingAsks, askOf and replyOf agree on every thread, action and service user', () => {
    const all = Object.values(THREADS).flat().map((c, i) => ({ ...c, action_id: i % 2 ? 'a' : 'b' }))
    expect([...cliThread.threadsByAction(all).entries()]).toEqual([...webThread.threadsByAction(all).entries()])
    for (const [name, thread] of Object.entries(THREADS))
      for (const action of ACTIONS)
        for (const service of [C, null]) {
          const label = `${name} ${JSON.stringify(action)} ${service}`
          expect(cliThread.pendingAsks(action, thread, service), label).toEqual(webThread.pendingAsks(action, thread, service))
          expect(cliThread.askOf(action, thread, service), label).toEqual(webThread.askOf(action, thread, service))
          expect(cliThread.replyOf(action, thread, service), label).toEqual(webThread.replyOf(action, thread, service))
        }
  })
})

describe('board window parity with the web', () => {
  it('CLOSED_HISTORY_DAYS and EVENTS_LIMIT agree with loadBoard', () => {
    expect(CLOSED_HISTORY_DAYS).toBe(webWindow.CLOSED_HISTORY_DAYS)
    expect(EVENTS_LIMIT).toBe(webWindow.EVENTS_LIMIT)
  })
})

describe('write helpers parity with the web', () => {
  const NAMES = ['a.md', 'Skýrsla á íslensku.md', 'ÞÆÖ ðé.pdf', '???', '', 'x'.repeat(181), 'mynd (1).PNG', 'a/b\c.txt']

  it('TAG_MAX and normalizeTag agree with tags.ts', () => {
    expect(TAG_MAX).toBe(webTags.TAG_MAX)
    for (const v of ['  Fyrir   SÝNINGU ', '', '   ', 'x'.repeat(40), 'x'.repeat(41), 'a, b', 'Árni	leiðarvísir', null])
      expect(normalizeTag(v)).toEqual(webTags.normalizeTag(v))
  })

  it('the card stamp rule matches the web', () => {
    expect(CARD_STAMP_DAYS).toBe(webCards.CARD_STAMP_DAYS)
  })

  it('upload limits and validateUpload agree with upload.ts', () => {
    expect(MAX_UPLOAD_BYTES).toBe(webUpload.MAX_UPLOAD_BYTES)
    expect(MAX_NAME_LENGTH).toBe(webUpload.MAX_NAME_LENGTH)
    for (const name of NAMES) {
      for (const size of [-1, 0, 1, webUpload.MAX_UPLOAD_BYTES, webUpload.MAX_UPLOAD_BYTES + 1]) {
        expect(validateUpload({ name, size }), `${name} ${size}`).toEqual(webUpload.validateUpload({ name, size }))
      }
    }
  })

  it('NOTE_MAX and normalizeNote agree with upload.ts', () => {
    expect(NOTE_MAX).toBe(webUpload.NOTE_MAX)
    for (const v of ['  a \r\n b ', '', 'x'.repeat(201), 'x'.repeat(200)]) expect(normalizeNote(v)).toEqual(webUpload.normalizeNote(v))
  })

  it('storageSafeName agrees with upload.ts', () => {
    for (const name of NAMES) expect(storageSafeName(name), name).toBe(webUpload.storageSafeName(name))
  })

  it('placeNewCard agrees with placement.ts', () => {
    expect(NEW_CARD_GAP).toBe(webPlacement.NEW_CARD_GAP)
    const size = { w: 250, h: 110 }
    const anchor = { x: 1450, y: 900, w: 300, h: 60 }
    const G = webPlacement.NEW_CARD_GAP
    const cases = [
      { anchor, center: { x: 0, y: 0 }, size, obstacles: [] },
      { anchor, center: { x: 0, y: 0 }, size, obstacles: [{ x: 1450 - G - 250, y: 900, w: 250, h: 110 }] },
      { anchor: null, center: { x: 500, y: 300 }, size, obstacles: [] },
      { anchor: null, center: { x: 500, y: 300 }, size, obstacles: [{ x: 375, y: 245, w: 250, h: 110 }] },
      { anchor: null, center: { x: 100.4, y: 100.6 }, size, obstacles: [] },
      { anchor, center: { x: 0, y: 0 }, size, obstacles: [{ x: -1e5, y: -1e5, w: 2e5, h: 2e5 }] },
    ]
    // Plus seeded random boards.
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let n = 0; n < 200; n++) {
      const obstacles = Array.from({ length: Math.floor(rand() * 12) }, () => ({
        x: Math.round(rand() * 1600),
        y: Math.round(rand() * 1600),
        w: 250,
        h: 120,
      }))
      const a = rand() < 0.5 ? null : { x: Math.round(rand() * 1200), y: Math.round(rand() * 1200), w: 292, h: 49 }
      cases.push({ anchor: a, center: { x: rand() * 1600, y: rand() * 1600 }, size: { w: 250, h: 120 }, obstacles })
    }
    for (const c of cases) expect(placeNewCard(c)).toEqual(webPlacement.placeNewCard(c))
  })

  it('itemInZone agrees with zoneMembers on, just inside and just outside each border', () => {
    const zone = { id: 'z', pos_x: 100, pos_y: 200, w: 600, h: 1300 }
    const zoneRect = webZones.zoneRect(zone, new Map())
    const board = { items: [], files: [], actions: [], plans: [] }
    const base = { id: 'i', status: 'new', title: 'Spjald', tags: [], module_id: null, updated_at: '2026-01-01T00:00:00Z' }
    const w = BOARD_SIZES.cardW
    const h = estimateCardHeight(base, board)
    const mid = { x: 400, y: 850 }
    // The centre of the card, and whether it lies in the box.
    const borders = {
      left: (d) => ({ ...mid, x: 100 + d }),
      right: (d) => ({ ...mid, x: 700 - d }),
      top: (d) => ({ ...mid, y: 200 + d }),
      bottom: (d) => ({ ...mid, y: 1500 - d }),
    }
    for (const [name, centre] of Object.entries(borders)) {
      for (const [d, inside] of [[0, true], [1, true], [-1, false]]) {
        const c = centre(d)
        const item = { ...base, pos_x: c.x - w / 2, pos_y: c.y - h / 2 }
        const rect = { x: item.pos_x, y: item.pos_y, w, h: estimateCardHeight(item, board) }
        const web = webZones.zoneMembers(zoneRect, [{ id: item.id, rect }], []).cards.length === 1
        expect(itemInZone(board, zone, item), `${name} ${d}`).toBe(web)
        expect(web, `${name} ${d}`).toBe(inside)
      }
    }
  })

  it('board sizes agree with the --hg-* tokens in vinnubord.css and NEW_CARD_SIZE in Board.tsx', () => {
    const css = readFileSync(new URL('../../src/vinnubord/vinnubord.css', import.meta.url), 'utf8')
    const token = (name) => {
      const m = css.match(new RegExp(`--hg-${name}:\s*([^;]+);`))
      if (!m) throw new Error(`token --hg-${name} missing`)
      return m[1].trim()
    }
    const px = (name) => Number(token(name).replace(/px$/, ''))
    const pads = (name) => token(name).split(/\s+/).map((v) => Number(v.replace(/px$/, '')))

    for (const [key, name] of Object.entries(CSS_TOKENS)) {
      expect(BOARD_SIZES[key], `${key} = --hg-${name}`).toBe(px(name))
    }
    // Shorthand paddings: top right bottom left, a missing left repeats right.
    const box = (name) => {
      const [t, r, b = t, l = r] = pads(name)
      return { y: t + b, x: r + l }
    }
    expect([BOARD_SIZES.modulePadY, BOARD_SIZES.modulePadX]).toEqual([box('module-pad').y, box('module-pad').x])
    expect([BOARD_SIZES.cardPadY, BOARD_SIZES.cardPadX]).toEqual([box('card-pad').y, box('card-pad').x])
    expect([BOARD_SIZES.chipPadY, BOARD_SIZES.chipPadX]).toEqual([box('card-chip-pad').y, box('card-chip-pad').x])
    expect(BOARD_SIZES.gap).toBe(webPlacement.NEW_CARD_GAP)
    // The pack head is padding, the title button (at least --hg-touch tall,
    // the same token the CLI reads as touch) and the title gap.
    expect(BOARD_SIZES.touch, 'touch = --hg-touch').toBe(px('touch'))
    expect(BOARD_SIZES.packHead).toBe(
      Math.round(px('pack-pad-top') + Math.max(px('touch'), px('pack-title-size') * 1.37) + px('pack-title-gap')),
    )
    // The rail starts at or above the first module.
    expect(px('pack-rail-top')).toBeLessThanOrEqual(BOARD_SIZES.packHead)

    const board = readFileSync(new URL('../../src/vinnubord/components/Board.tsx', import.meta.url), 'utf8')
    const m = board.match(/const NEW_CARD_SIZE = \{ w: (\d+), h: (\d+) \}/)
    expect(m).not.toBeNull()
    expect(BOARD_SIZES.cardW).toBe(Number(m[1]))
    expect(BOARD_SIZES.newCardH).toBe(Number(m[2]))
  })
})

describe('paging parity with the web', () => {
  it('the constants agree with paging.ts', () => {
    for (const k of ['PAGE_SIZE', 'MAX_PAGES', 'RANGE_PAST_END', 'TOO_MANY_ROWS']) expect(cliPaging[k], k).toBe(webPaging[k])
  })

  it('every list the CLI loads has the order of the web', () => {
    expect(Object.keys(cliPaging.BOARD_ORDER)).toHaveLength(13)
    for (const [list, order] of Object.entries(cliPaging.BOARD_ORDER)) expect(order, list).toEqual([...webPaging.BOARD_ORDER[list]])
  })

  it('fetchAll and ordered agree with paging.ts', async () => {
    const rows = (n, start = 0) => Array.from({ length: n }, (_, i) => ({ id: start + i }))
    const pastEnd = { message: 'Requested range not satisfiable', code: webPaging.RANGE_PAST_END }
    const boom = { message: 'fetch failed' }
    // name: [the pages the server answers with (the last one repeats), rows expected]
    const SCRIPTS = {
      'one short page': [[{ data: rows(282), error: null, count: 282 }], 282],
      'two pages': [[{ data: rows(1000), error: null, count: 1118 }, { data: rows(118, 1000), error: null, count: 1118 }], 1118],
      'a cap below the page size': [
        [
          { data: rows(400), error: null, count: 900 },
          { data: rows(400, 400), error: null, count: 900 },
          { data: rows(100, 800), error: null, count: 900 },
        ],
        900,
      ],
      'no count': [[{ data: rows(1000), error: null, count: null }, { data: rows(5, 1000), error: null, count: null }], 1005],
      'the list shrank': [[{ data: rows(1000), error: null, count: 1001 }, { data: null, error: pastEnd }], 1000],
      'an empty list': [[{ data: [], error: null, count: 0 }], 0],
      'an empty later page': [[{ data: rows(1000), error: null, count: 1001 }, { data: [], error: null, count: 1001 }], 1000],
      'the first offset refused': [[{ data: null, error: pastEnd }], 0],
      'the first page fails': [[{ data: null, error: boom }], 0],
      'a later page fails': [[{ data: rows(1000), error: null, count: 1118 }, { data: null, error: boom }], 0],
      'a list that never ends': [[{ data: rows(1000), error: null, count: 1e9 }], 0],
    }
    for (const [name, [pages, expected]] of Object.entries(SCRIPTS)) {
      const run = async (fetchAll) => {
        const calls = []
        const out = await fetchAll(async (from, to) => {
          calls.push([from, to])
          return pages[Math.min(calls.length - 1, pages.length - 1)]
        })
        return { out, calls }
      }
      const cli = await run(cliPaging.fetchAll)
      expect(cli, name).toEqual(await run(webPaging.fetchAll))
      expect(cli.out.data, name).toHaveLength(expected)
    }

    for (const list of Object.keys(cliPaging.BOARD_ORDER)) {
      const trace = (ordered) => {
        const seen = []
        const q = {
          order(column) {
            seen.push(column)
            return q
          },
        }
        ordered(q, list)
        return seen
      }
      expect(trace(cliPaging.ordered), list).toEqual(trace(webPaging.ordered))
    }
  })
})

describe('file rules parity with the web', () => {
  const rows = [{ id: 'a', comment_id: null }, { id: 'b', comment_id: 'c1' }, { id: 'c' }, { id: 'd', comment_id: '' }]
  it('documentFiles and isPicture agree with the web', () => {
    expect(cliFiles.documentFiles(rows)).toEqual(webFiles.documentFiles(rows))
    expect(cliFiles.documentFiles(rows).map((r) => r.id)).toEqual(['a', 'c', 'd'])
    for (const r of rows) expect(cliFiles.isPicture(r)).toBe(webFiles.isPicture(r))
  })
  it('picturesByComment agrees', () => {
    const files = [
      { id: 'p2', comment_id: 'c1', created_at: '2026-12-08T14:33:00+00:00' },
      { id: 'p1', comment_id: 'c1', created_at: '2026-12-08T14:32:00+00:00' },
      { id: 'p3', comment_id: 'c2', created_at: '2026-12-08T14:30:00+00:00' },
      { id: 'd1', comment_id: null, created_at: '2026-12-08T14:31:00+00:00' },
      { id: 'd2', created_at: '2026-12-08T14:31:30+00:00' },
      { id: 'p4', comment_id: 'c3', created_at: '2026-12-08T14:20:00+00:00', updated_at: '2026-12-08T14:40:00+00:00' },
      { id: 'p6', comment_id: 'c4', created_at: '2026-12-08T14:25:00+00:00' },
      { id: 'p5', comment_id: 'c4', created_at: '2026-12-08T14:25:00+00:00' },
    ]
    const cli = cliFiles.picturesByComment(files)
    const web = webFiles.picturesByComment(files)
    expect([...cli.keys()]).toEqual([...web.keys()])
    for (const [k, list] of web) expect(cli.get(k).map((f) => f.id)).toEqual(list.map((f) => f.id))
    expect(cli.get('c1').map((f) => f.id)).toEqual(['p1', 'p2'])
    expect([...cli.keys()]).toEqual(['c4', 'c2', 'c1', 'c3'])
    expect(cli.get('c4').map((f) => f.id)).toEqual(['p5', 'p6'])
  })
})

describe('plan order parity with the web', () => {
  const p = (id, status, needs = [], prompt = `Lotuheiti: ${id}`, name = `Plan ${id.toUpperCase()}: efni`, hold = null) => ({ id, name, status, needs, prompt, hold })
  const STATES = ['todo', 'building', 'done']
  // Every status of a, b and c, with c needing a and b, d needing c, a plan
  // without a prompt, a missing id, a cycle and a self reference.
  const boards = []
  for (const a of STATES) for (const b of STATES) for (const c of STATES) {
    boards.push([p('a', a), p('b', b), p('c', c, ['a', 'b']), p('d', 'todo', ['c'])])
  }
  boards.push([p('a', 'todo', [], null), p('b', 'todo', [], null)])
  boards.push([p('a', 'todo', ['gone'])])
  boards.push([p('a', 'todo', ['b']), p('b', 'todo', ['a'])])
  boards.push([p('a', 'todo', ['b']), p('b', 'todo', ['a']), p('c', 'todo')])
  boards.push([p('a', 'todo', ['a'], ' ', 'Plan A, með kommu')])
  // A stopped plan: open otherwise, waiting otherwise, building, and a blank hold.
  for (const hold of ['Fable lota uppfærir planið fyrst', '  ']) {
    boards.push([p('a', 'todo', [], 'Lotuheiti: a', 'Plan A: efni', hold), p('b', 'todo', ['a'])])
    boards.push([p('a', 'todo'), p('b', 'todo', ['a'], 'Lotuheiti: b', 'Plan B: efni', hold)])
    boards.push([p('a', 'building', [], 'Lotuheiti: a', 'Plan A: efni', hold), p('b', 'todo', [], null, 'Plan B: efni', hold)])
  }
  boards.push([])

  it('exports the same functions', () => {
    expect(Object.keys(cliOrder).sort()).toEqual(Object.keys(webOrder).sort())
  })

  it('every function agrees on every board', () => {
    for (const plans of boards) {
      expect([...cliOrder.planStates(plans)]).toEqual([...webOrder.planStates(plans)])
      expect(cliOrder.usesOrder(plans)).toBe(webOrder.usesOrder(plans))
      expect(cliOrder.openPlans(plans)).toEqual(webOrder.openPlans(plans))
      expect(cliOrder.nextPlan(plans)).toEqual(webOrder.nextPlan(plans))
      expect(cliOrder.orderLine(plans)).toEqual(webOrder.orderLine(plans))
      for (const one of plans) {
        expect(cliOrder.hasPrompt(one)).toBe(webOrder.hasPrompt(one))
        expect(cliOrder.holdOf(one)).toBe(webOrder.holdOf(one))
        expect(cliOrder.planShort(one.name)).toBe(webOrder.planShort(one.name))
        for (const needs of [[], ['a'], ['b'], ['c'], ['d'], ['a', 'b'], ['x']]) {
          expect(cliOrder.needsProblem(one.id, needs, plans)).toBe(webOrder.needsProblem(one.id, needs, plans))
          expect(cliOrder.needsProblem(null, needs, plans)).toBe(webOrder.needsProblem(null, needs, plans))
        }
      }
    }
    for (const names of [[], ['A'], ['A', 'B'], ['A', 'B', 'C']]) {
      expect(cliOrder.joinNames(names, 'og')).toBe(webOrder.joinNames(names, 'og'))
    }
  })
})
