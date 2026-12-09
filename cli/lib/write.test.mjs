import { describe, it, expect } from 'vitest'
import {
  actionFields,
  BOARD_SIZES,
  boardRects,
  doneFields,
  estimateCardHeight,
  guardClose,
  guardStart,
  holdRefused,
  idRange,
  itemInZone,
  mimeFor,
  normalizeTag,
  replyTarget,
  normalizeReason,
  normalizeWaitsFor,
  normalizeTitle,
  parseDay,
  parseHold,
  parseKeywords,
  parseNeeds,
  NOTE_MAX,
  normalizeNote,
  normalizeRepoPath,
  parseCommand,
  parseTags,
  pickOne,
  placeInZone,
  promptOf,
  placeItem,
  placeItemInZone,
  placeNewCard,
  resolveModule,
  resolveZone,
  resolveShort,
  statusPatch,
  storagePath,
  validateUpload,
} from './write.mjs'

const C = { id: 'p-c', user_id: 'u-c', short: 'C', display_name: 'Claude', is_service: true }
const H = { id: 'p-h', user_id: 'u-h', short: 'H', display_name: 'Heimir', is_service: false }
const A = { id: 'p-a', user_id: 'u-a', short: 'Á', display_name: 'Árni', is_service: false }
const participants = [H, A, C]

describe('guardClose', () => {
  const item = { id: 'i1', status: 'building' }
  const open = { id: 'q1', item_id: 'i1', answer: null, answered_at: null }
  const answered = { id: 'q2', item_id: 'i1', answer: 'Já', answered_at: '2026-10-31T10:00:00Z' }
  const action = { id: 'a1', item_id: 'i1', done_at: null }
  const doneAction = { id: 'a2', item_id: 'i1', done_at: '2026-10-31T10:00:00Z' }

  it('refuses with an unanswered question', () => {
    const r = guardClose(item, [open, answered], [], false)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('1 ósvaraða spurningu')
    expect(r.reason).toContain('--force')
  })

  it('refuses with an open action and counts in Icelandic plural', () => {
    const r = guardClose(item, [], [action, { ...action, id: 'a3' }], false)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('2 opin handtök')
  })

  it('names both counts', () => {
    const r = guardClose(item, [open, { ...open, id: 'q3' }], [action], false)
    expect(r.reason).toContain('2 ósvaraðar spurningar og 1 opið handtak')
  })

  it('allows with --force', () => {
    expect(guardClose(item, [open], [action], true)).toEqual({ ok: true })
  })

  it('allows when everything is answered and done', () => {
    expect(guardClose(item, [answered], [doneAction], false)).toEqual({ ok: true })
  })

  it('ignores rows of other items', () => {
    expect(guardClose(item, [{ ...open, item_id: 'i2' }], [{ ...action, item_id: 'i2' }], false)).toEqual({ ok: true })
  })
})

describe('resolveShort', () => {
  it('finds Árni by Á, in any case', () => {
    expect(resolveShort(participants, 'Á')).toBe('u-a')
    expect(resolveShort(participants, 'á')).toBe('u-a')
    expect(resolveShort(participants, ' c ')).toBe('u-c')
  })

  it('gives null for none', () => {
    expect(resolveShort(participants, 'none')).toBeNull()
    expect(resolveShort(participants, 'NONE')).toBeNull()
  })

  it('throws an Icelandic error naming the known shorts for an unknown one', () => {
    expect(() => resolveShort(participants, 'X')).toThrow(/Enginn þátttakandi.*X.*H, Á, C/)
  })
})

describe('parseTags', () => {
  it('splits on commas, trims and drops empty tags', () => {
    expect(parseTags('a, b,,c')).toEqual(['a', 'b', 'c'])
  })

  it('drops duplicates and gives [] for an empty string', () => {
    expect(parseTags('a,a , b')).toEqual(['a', 'b'])
    expect(parseTags('')).toEqual([])
    expect(parseTags(' , ')).toEqual([])
  })
})

describe('statusPatch', () => {
  it('clears waiting_on when the status is not waiting', () => {
    expect(statusPatch('building', undefined)).toEqual({ status: 'building', waiting_on: null })
    expect(statusPatch('done', null)).toEqual({ status: 'done', waiting_on: null })
  })

  it('refuses a person to wait on with a status other than waiting', () => {
    expect(() => statusPatch('ready', 'u-h')).toThrow(/--waiting-on/)
  })

  it('allows waiting with nobody to wait on', () => {
    expect(statusPatch('waiting', undefined)).toEqual({ status: 'waiting' })
    expect(statusPatch('waiting', null)).toEqual({ status: 'waiting', waiting_on: null })
    expect(statusPatch('waiting', 'u-h')).toEqual({ status: 'waiting', waiting_on: 'u-h' })
  })

  it('a person alone moves the item to waiting on them, none alone clears waiting_on', () => {
    expect(statusPatch(undefined, 'u-a')).toEqual({ status: 'waiting', waiting_on: 'u-a' })
    expect(statusPatch(undefined, null)).toEqual({ waiting_on: null })
    expect(statusPatch(undefined, undefined)).toEqual({})
  })

  it('refuses an unknown status', () => {
    expect(() => statusPatch('finished', undefined)).toThrow(/Óþekkt staða/)
  })
})

describe('resolveModule', () => {
  const modules = [
    { id: 'm1', slug: 'efnaskra' },
    { id: 'm2', slug: 'gatlistar' },
  ]
  it('finds a module by slug and gives null for none', () => {
    expect(resolveModule(modules, 'gatlistar')).toBe('m2')
    expect(resolveModule(modules, 'none')).toBeNull()
  })
  it('throws for an unknown slug', () => {
    expect(() => resolveModule(modules, 'nope')).toThrow(/Enginn módúll/)
  })
})

describe('idRange and pickOne', () => {
  it('turns a prefix of 8 hex characters into a uuid range', () => {
    expect(idRange('1A2B3C4D')).toEqual({
      prefix: '1a2b3c4d',
      lo: '1a2b3c4d-0000-0000-0000-000000000000',
      hi: '1a2b3c4d-ffff-ffff-ffff-ffffffffffff',
    })
  })

  it('accepts a leading # and dashes inside the prefix', () => {
    expect(idRange('#1a2b3c4d-9e').lo).toBe('1a2b3c4d-9e00-0000-0000-000000000000')
    expect(idRange('#1a2b3c4d-9e').prefix).toBe('1a2b3c4d9e')
  })

  it('a full uuid is its own range', () => {
    const id = '6ea33ea7-0072-4e4b-a625-156ebf487399'
    expect(idRange(id)).toEqual({ prefix: id.replace(/-/g, ''), lo: id, hi: id })
  })

  it('refuses short, too long or non hex input', () => {
    expect(() => idRange('1a2b3c4')).toThrow(/minnsta kosti 8/)
    expect(() => idRange('verk-1234567')).toThrow(/minnsta kosti 8/)
    expect(() => idRange('')).toThrow(/minnsta kosti 8/)
    expect(() => idRange('1'.repeat(33))).toThrow(/minnsta kosti 8/)
  })

  const rows = [{ id: '1a2b3c4d-0000-4000-8000-000000000001' }, { id: '1a2b3c4d-9999-4000-8000-000000000002' }]

  it('picks the one row whose id starts with the prefix', () => {
    expect(pickOne(rows, '1a2b3c4d9', 'item')).toBe(rows[1])
    expect(pickOne(rows, rows[0].id, 'item')).toBe(rows[0])
    expect(pickOne(rows, '#1A2B3C4D-0', 'item')).toBe(rows[0])
  })

  it('reports a missing and an ambiguous prefix in Icelandic', () => {
    expect(() => pickOne(rows, 'ffffffff', 'item')).toThrow(/passar ekki við neitt verk/)
    expect(() => pickOne(rows, 'ffffffff', 'question')).toThrow(/neina spurningu/)
    expect(() => pickOne(rows, '1a2b3c4d', 'item')).toThrow(/fleiri en eitt.*lengra/)
  })
})

describe('parseCommand', () => {
  const spec = { title: 'value', file: 'multi', force: 'bool' }

  it('reads positionals, value, multi and boolean flags and the global flags', () => {
    const r = parseCommand(
      ['item', 'create', '--title', 'T', '--file', 'a.md', '--file=b.png', '--force', '--project', 'metta', '--json'],
      spec,
      'item create',
    )
    expect(r.positional).toEqual(['item', 'create'])
    expect(r.flags).toEqual({ title: 'T', file: ['a.md', 'b.png'], force: true, project: 'metta', json: true })
  })

  it('rejects an unknown flag', () => {
    expect(() => parseCommand(['item', 'create', '--titel', 'T'], spec, 'item create')).toThrow(
      /Óþekktur rofi --titel fyrir huginn item create/,
    )
  })

  it('does not let a value flag swallow the next flag', () => {
    expect(() => parseCommand(['item', 'create', '--title', '--force'], spec, 'item create')).toThrow(/--title vantar gildi/)
    expect(() => parseCommand(['item', 'create', '--title'], spec, 'item create')).toThrow(/--title vantar gildi/)
  })

  it('keeps a word after a boolean flag as a positional', () => {
    const r = parseCommand(['item', 'close', '--force', 'abcdef12'], spec, 'item close')
    expect(r.positional).toEqual(['item', 'close', 'abcdef12'])
    expect(r.flags.force).toBe(true)
  })

  it('rejects a value on a boolean flag and a repeated single flag', () => {
    expect(() => parseCommand(['x', '--force=yes'], spec, 'x')).toThrow(/--force tekur ekki gildi/)
    expect(() => parseCommand(['x', '--title', 'a', '--title', 'b'], spec, 'x')).toThrow(/oftar en einu sinni/)
  })

  it('accepts an empty value, so --tags "" can clear tags', () => {
    expect(parseCommand(['x', '--title', ''], spec, 'x').flags.title).toBe('')
  })

  it('pins the flag shapes of action cancel and action set', () => {
    const r = parseCommand(['x', '--reason', 'r'], { reason: 'value' }, 'action cancel')
    expect(r.positional).toEqual(['x'])
    expect(r.flags).toEqual({ reason: 'r' })
    expect(() => parseCommand(['x', '--body'], { body: 'value' }, 'action set')).toThrow('--body vantar gildi.')
  })
})

describe('upload rules', () => {
  it('copies the web limits', () => {
    expect(validateUpload({ name: 'a.md', size: 10 })).toEqual({ ok: true })
    expect(validateUpload({ name: 'a.md', size: 0 }).ok).toBe(false)
    expect(validateUpload({ name: 'a.md', size: 52428801 }).ok).toBe(false)
    expect(validateUpload({ name: `${'x'.repeat(178)}.md`, size: 1 }).ok).toBe(false)
  })

  it('builds the storage path like the web: project, item, uuid and a safe name', () => {
    expect(storagePath('pr', 'it', 'uu', 'Skýrsla á íslensku.md')).toBe('pr/it/uu_Skyrsla_a_islensku.md')
  })

  it('guesses a mime type from the extension, null when unknown', () => {
    expect(mimeFor('a.MD')).toBe('text/markdown')
    expect(mimeFor('a.png')).toBe('image/png')
    expect(mimeFor('a.weird')).toBeNull()
  })
})

describe('normalizeRepoPath', () => {
  it('trims, turns backslashes into slashes, strips a leading ./ and collapses //', () => {
    expect(normalizeRepoPath(' docs\\plans\\a.md ')).toBe('docs/plans/a.md')
    expect(normalizeRepoPath('./docs/a.md')).toBe('docs/a.md')
    expect(normalizeRepoPath('docs//a.md')).toBe('docs/a.md')
    expect(normalizeRepoPath('docs/a.md')).toBe('docs/a.md')
  })
  it('refuses a path that is empty after normalising', () => {
    expect(() => normalizeRepoPath('  ')).toThrow('Slóðin er tóm.')
    expect(() => normalizeRepoPath('./')).toThrow('Slóðin er tóm.')
  })
})

// ---------- placement ----------

const S = BOARD_SIZES

function board(extra = {}) {
  return {
    packages: [
      { id: 'pk2', name: 'Annar', position: 1, pos_x: 1450, pos_y: 880 },
      { id: 'pk1', name: 'Grunnur', position: 0, pos_x: 1450, pos_y: 60 },
    ],
    modules: [
      { id: 'm2', package_id: 'pk1', slug: 'b', name: 'Gátlistar', status_line: 'Lína um stöðu', position: 1 },
      { id: 'm1', package_id: 'pk1', slug: 'a', name: 'Yfirlit', status_line: null, position: 0 },
      { id: 'm3', package_id: 'pk2', slug: 'c', name: 'Birgðir', status_line: null, position: 0 },
      { id: 'm4', package_id: null, slug: 'd', name: 'Laus', status_line: null, position: 0 },
    ],
    items: [],
    plans: [],
    files: [],
    actions: [],
    ...extra,
  }
}

function card(id, x, y, extra = {}) {
  return { id, status: 'new', title: 'Spjald', tags: [], pos_x: x, pos_y: y, module_id: null, ...extra }
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

function obstaclesOf(b) {
  const { packs } = boardRects(b)
  const cards = b.items
    .filter((i) => i.status !== 'done' && i.status !== 'dropped')
    .map((i) => ({ x: i.pos_x, y: i.pos_y, w: S.cardW, h: estimateCardHeight(i, b) }))
  return [...packs, ...cards]
}

describe('boardRects', () => {
  it('stacks modules in their pack below the pack title, in position order', () => {
    const { modules, packs } = boardRects(board())
    const m1 = modules.get('m1')
    const m2 = modules.get('m2')
    expect(m1.x).toBe(1450 + S.moduleIndent)
    expect(m1.y).toBe(60 + S.packHead)
    expect(m1.w).toBe(S.packW - S.moduleIndent)
    expect(m2.y).toBe(m1.y + m1.h + S.moduleGap)
    // A status line makes the module taller.
    expect(m2.h).toBeGreaterThan(m1.h)
    expect(packs.find((p) => p.x === 1450 && p.y === 60).h).toBe(S.packHead + m1.h + S.moduleGap + m2.h + S.moduleGap)
  })

  it('leaves out a module that is in no pack (it is not drawn on the board)', () => {
    expect(boardRects(board()).modules.has('m4')).toBe(false)
  })
})

describe('estimateCardHeight', () => {
  // Long enough that the card clears the newCardH floor, so extra rows show.
  const TITLE = 'Mjög langur titill '.repeat(4)

  it('is at least the size the web assumes for an undrawn card', () => {
    expect(estimateCardHeight({ title: 'Stutt', tags: [] })).toBeGreaterThanOrEqual(S.newCardH)
  })

  it('grows with a long title and plans', () => {
    const base = estimateCardHeight({ id: 'x', title: TITLE, tags: [] })
    const long = estimateCardHeight({ id: 'x', title: 'Mjög langur titill '.repeat(6), tags: [] })
    const plans = estimateCardHeight({ id: 'x', title: TITLE, tags: [] }, { plans: [{ item_id: 'x' }] })
    expect(long).toBeGreaterThan(base)
    expect(plans).toBeGreaterThan(base)
  })

  it('a picture in a message adds no file chip', () => {
    const base = estimateCardHeight({ id: 'x', title: TITLE, tags: [] })
    expect(estimateCardHeight({ id: 'x', title: TITLE, tags: [] }, { files: [{ item_id: 'x', comment_id: 'c1' }] })).toBe(base)
    expect(estimateCardHeight({ id: 'x', title: TITLE, tags: [] }, { files: [{ item_id: 'x' }] })).toBeGreaterThan(base)
  })

  it('ignores tags, counts the module line and the stamp row only within 7 days', () => {
    const now = Date.parse('2026-11-03T12:00:00Z')
    const quiet = estimateCardHeight({ id: 'x', title: TITLE, tags: [], updated_at: '2026-10-01T00:00:00Z' }, {}, now)
    const tagged = estimateCardHeight({ id: 'x', title: TITLE, tags: ['a', 'b', 'c'], updated_at: '2026-10-01T00:00:00Z' }, {}, now)
    const withModule = estimateCardHeight({ id: 'x', title: TITLE, tags: [], module_id: 'm', updated_at: '2026-10-01T00:00:00Z' }, {}, now)
    const recent = estimateCardHeight({ id: 'x', title: TITLE, tags: [], updated_at: '2026-10-27T13:00:00Z' }, {}, now)
    const exact = estimateCardHeight({ id: 'x', title: TITLE, tags: [], updated_at: '2026-10-27T12:00:00Z' }, {}, now)
    const edge = estimateCardHeight({ id: 'x', title: TITLE, tags: [], updated_at: '2026-10-27T11:00:00Z' }, {}, now)
    expect(tagged).toBe(quiet)
    expect(withModule).toBeGreaterThan(quiet)
    expect(recent).toBeGreaterThan(quiet)
    expect(exact).toBeGreaterThan(quiet)
    expect(edge).toBe(quiet)
  })
})

describe('placeItem', () => {
  it('reserves room for the stamp and module rows of the new card', () => {
    const TITLE = 'Mjög langur titill '.repeat(4)
    const old = '2026-10-01T00:00:00Z'
    const plain = estimateCardHeight({ id: 'x', title: TITLE, tags: [], updated_at: old })
    const b0 = board()
    const m2 = boardRects(b0).modules.get('m2')
    const spot = { x: m2.x - S.gap - S.cardW, y: m2.y }
    // An open card just under the short estimate: only the taller card hits it.
    const blocker = card('blk', spot.x, spot.y + plain, { title: TITLE, updated_at: old })
    const b = board({ items: [blocker] })
    expect(placeItem(b, 'm2', { title: TITLE, tags: [] })).not.toEqual(spot)
  })

  it('puts a card for a module left of the module, top aligned, on an empty board', () => {
    const b = board()
    const m2 = boardRects(b).modules.get('m2')
    expect(placeItem(b, 'm2')).toEqual({ x: m2.x - S.gap - S.cardW, y: m2.y })
  })

  it('tries the right side of the module when the left spot holds a card', () => {
    const m1 = boardRects(board()).modules.get('m1')
    const b = board({ items: [card('c1', m1.x - S.gap - S.cardW, m1.y)] })
    expect(placeItem(b, 'm1')).toEqual({ x: m1.x + m1.w + S.gap, y: m1.y })
  })

  it('closed cards are not obstacles', () => {
    const m1 = boardRects(board()).modules.get('m1')
    const b = board({ items: [card('c1', m1.x - S.gap - S.cardW, m1.y, { status: 'dropped' })] })
    expect(placeItem(b, 'm1')).toEqual({ x: m1.x - S.gap - S.cardW, y: m1.y })
  })

  it('never lands on a card or a pack, even in a crowded column', () => {
    const m1 = boardRects(board()).modules.get('m1')
    const items = []
    // A wall of cards down both sides of the module, further than the candidate steps reach.
    for (let k = 0; k < 30; k++) {
      items.push(card(`l${k}`, m1.x - S.gap - S.cardW, m1.y + k * 150))
      items.push(card(`r${k}`, m1.x + m1.w + S.gap, m1.y + k * 150))
    }
    const b = board({ items })
    const pos = placeItem(b, 'm1')
    const rect = { ...pos, w: S.cardW, h: estimateCardHeight({ title: '', tags: [] }) }
    for (const o of obstaclesOf(b)) expect(overlaps(rect, o)).toBe(false)
    expect(Number.isInteger(pos.x) && Number.isInteger(pos.y)).toBe(true)
  })

  it('without a module, lands near the top left of what is on the board, off every pack and card', () => {
    const b = board({ items: [card('c1', 1100, 60)] })
    const pos = placeItem(b, null)
    const rect = { ...pos, w: S.cardW, h: estimateCardHeight({ title: '', tags: [] }) }
    for (const o of obstaclesOf(b)) expect(overlaps(rect, o)).toBe(false)
    expect(Math.abs(pos.x - 1100)).toBeLessThan(1000)
    expect(Math.abs(pos.y - 60)).toBeLessThan(1000)
  })

  it('a module in no pack is placed like no module', () => {
    const b = board()
    expect(placeItem(b, 'm4')).toEqual(placeItem(b, null))
  })

  it('on an empty board with nothing at all, starts at the origin', () => {
    expect(placeItem({ packages: [], modules: [], items: [] }, null)).toEqual({ x: 0, y: 0 })
  })

  it('uses the height of the new card, so a tall card does not reach into the card below', () => {
    const m1 = boardRects(board()).modules.get('m1')
    const below = card('c1', m1.x - S.gap - S.cardW, m1.y + 130)
    const b = board({ items: [below] })
    const tall = { title: 'Mjög langur titill '.repeat(8), tags: ['a', 'b'] }
    const pos = placeItem(b, 'm1', tall)
    const rect = { ...pos, w: S.cardW, h: estimateCardHeight(tall) }
    for (const o of obstaclesOf(b)) expect(overlaps(rect, o)).toBe(false)
  })
})

describe('placeNewCard port', () => {
  it('centres on the view centre without an anchor', () => {
    expect(placeNewCard({ anchor: null, center: { x: 500, y: 300 }, size: { w: 250, h: 110 }, obstacles: [] })).toEqual({
      x: 375,
      y: 245,
    })
  })
})

describe('normalizeNote', () => {
  it('trims and collapses whitespace, line endings included', () => {
    expect(normalizeNote('  Hönnunarskjal\r\n  fyrir Heimi\t ')).toEqual({ ok: true, note: 'Hönnunarskjal fyrir Heimi' })
  })
  it('gives null for empty, whitespace, null and undefined', () => {
    for (const v of ['', '   ', '\n\n', null, undefined]) expect(normalizeNote(v)).toEqual({ ok: true, note: null })
  })
  it('accepts exactly NOTE_MAX characters and refuses one more, in Icelandic', () => {
    expect(normalizeNote('a'.repeat(NOTE_MAX))).toEqual({ ok: true, note: 'a'.repeat(NOTE_MAX) })
    expect(normalizeNote('a'.repeat(NOTE_MAX + 1))).toEqual({ ok: false, reason: 'Lýsing má mest vera 200 stafir.' })
  })
  it('measures after collapsing, so padding never counts', () => {
    expect(normalizeNote(' '.repeat(50) + 'a'.repeat(NOTE_MAX))).toEqual({ ok: true, note: 'a'.repeat(NOTE_MAX) })
  })
})

describe('normalizeTag', () => {
  it('lowercases, collapses whitespace and refuses empty, long and comma', () => {
    expect(normalizeTag('  Fyrir   SÝNINGU ')).toEqual({ ok: true, name: 'fyrir sýningu' })
    expect(normalizeTag('')).toEqual({ ok: false, reason: 'Taggið þarf nafn.' })
    expect(normalizeTag('x'.repeat(41))).toEqual({ ok: false, reason: 'Tagg má mest vera 40 stafir.' })
    expect(normalizeTag('a, b')).toEqual({ ok: false, reason: 'Tagg má ekki hafa kommu.' })
  })
})

describe('parseKeywords', () => {
  it('splits on commas, lowercases, trims, drops empties and duplicates', () => {
    expect(parseKeywords('Social Media, efni ,SOCIAL MEDIA,,instagram')).toEqual(['social media', 'efni', 'instagram'])
    expect(parseKeywords('')).toEqual([])
  })
})

describe('resolveZone', () => {
  const zones = [
    { id: 'z1', title: 'Óraðað' },
    { id: 'z2', title: 'Tilboð' },
  ]

  it('finds a box by name in any case and with stray spaces', () => {
    expect(resolveZone(zones, ' óraðað ').id).toBe('z1')
    expect(resolveZone(zones, 'TILBOÐ').id).toBe('z2')
  })

  it('names the known boxes when none matches', () => {
    expect(() => resolveZone(zones, 'Afsal')).toThrow('Kassinn Afsal fannst ekki. Kassar: Óraðað, Tilboð.')
    expect(() => resolveZone([], 'Afsal')).toThrow('Kassinn Afsal fannst ekki. Engir kassar eru á borðinu.')
  })

  it('refuses a name two boxes share and a blank name', () => {
    expect(() => resolveZone([...zones, { id: 'z3', title: 'tilboð' }], 'Tilboð')).toThrow(
      'Fleiri en einn kassi heitir Tilboð. Endurnefndu annan þeirra.',
    )
    expect(() => resolveZone(zones, '  ')).toThrow('--zone vantar gildi.')
  })
})

describe('placeInZone', () => {
  const zone = { id: 'z', pos_x: 1000, pos_y: 500, w: 600, h: 1300 }
  const size = { w: 250, h: 120 }
  const at = (x, y) => ({ x, y, w: 250, h: 120 })

  it('starts under the box name, inside the left edge', () => {
    expect(placeInZone(zone, size, [])).toEqual({ pos: { x: 1024, y: 540 }, h: 1300 })
  })

  it('takes the second column when the first slot holds a card', () => {
    expect(placeInZone(zone, size, [at(1024, 540)]).pos).toEqual({ x: 1314, y: 540 })
  })

  it('goes below a full row and keeps the 40 px gap', () => {
    expect(placeInZone(zone, size, [at(1024, 540), at(1314, 540)]).pos).toEqual({ x: 1024, y: 700 })
  })

  it('steps around a card dropped anywhere in the box', () => {
    // The card straddles both columns, so the first free slot is below it.
    expect(placeInZone(zone, size, [at(1100, 560)]).pos).toEqual({ x: 1024, y: 720 })
  })

  it('grows the box when no slot is left inside it', () => {
    const r = placeInZone({ ...zone, h: 200 }, size, [at(1024, 540), at(1314, 540)])
    expect(r.pos).toEqual({ x: 1024, y: 700 })
    expect(r.h).toBe(344)
  })

  it('uses one column in a box narrower than a card and never shrinks the box', () => {
    const r = placeInZone({ ...zone, w: 160 }, size, [at(1024, 540)])
    expect(r.pos).toEqual({ x: 1024, y: 700 })
    expect(r.h).toBe(1300)
  })

  it('lands below the lowest card however long the column is', () => {
    const cards = Array.from({ length: 300 }, (_, k) => at(1024, 540 + k * 160))
    const r = placeInZone({ ...zone, w: 300 }, size, cards)
    for (const c of cards) expect(overlaps({ ...r.pos, ...size }, c)).toBe(false)
    expect(r.pos).toEqual({ x: 1024, y: 540 + 300 * 160 })
    expect(r.h).toBe(r.pos.y + 120 + 24 - 500)
  })
})

describe('placeItemInZone and itemInZone', () => {
  const zone = { id: 'z', pos_x: 0, pos_y: 0, w: 600, h: 1300 }
  const old = '2026-01-01T00:00:00Z'
  const now = Date.parse('2026-11-25T12:00:00Z')

  it('a moved card is not its own obstacle', () => {
    const a = card('a', 24, 40, { updated_at: old })
    expect(placeItemInZone({ items: [a] }, zone, a, now).pos).toEqual({ x: 24, y: 40 })
  })

  it('other cards are obstacles, a card closed long ago is not', () => {
    const a = card('a', 24, 40, { updated_at: old })
    const gone = card('g', 314, 40, { status: 'done', closed_at: old, updated_at: old })
    expect(placeItemInZone({ items: [a, gone] }, zone, { title: 'Ný', tags: [] }, now).pos).toEqual({ x: 314, y: 40 })
  })

  it('a card closed under three days ago is still an obstacle', () => {
    const closed_at = new Date(now - 2 * 86_400_000).toISOString()
    const lingering = card('l', 24, 40, { status: 'done', closed_at, updated_at: old })
    expect(placeItemInZone({ items: [lingering] }, zone, { title: 'Ný', tags: [] }, now).pos).toEqual({ x: 314, y: 40 })
  })

  it('a card lies in a box when its centre does', () => {
    expect(itemInZone({}, zone, card('a', 24, 40, { updated_at: old }))).toBe(true)
    expect(itemInZone({}, zone, card('b', 590, 40, { updated_at: old }))).toBe(false)
    expect(itemInZone({}, zone, card('c', 24, 1290, { updated_at: old }))).toBe(false)
  })
})

describe('placeItem and boxes', () => {
  it('without a module, a new card never lands inside a box', () => {
    const zone = { id: 'z', pos_x: 0, pos_y: 0, w: 600, h: 1300 }
    const b = { packages: [], modules: [], items: [], zones: [zone] }
    const pos = placeItem(b, null, { title: 'Nýtt', tags: [] })
    const rect = { ...pos, w: S.cardW, h: estimateCardHeight({ title: 'Nýtt', tags: [], updated_at: new Date().toISOString() }) }
    expect(overlaps(rect, { x: 0, y: 0, w: 600, h: 1300 })).toBe(false)
  })

  it('a card for a module in no pack keeps out of the boxes too', () => {
    const plain = board()
    const zone = { id: 'z', pos_x: 1000, pos_y: 0, w: 420, h: 1300 }
    const zoneRect = { x: 1000, y: 0, w: 420, h: 1300 }
    const h = estimateCardHeight({ title: 'Nýtt', tags: [], module_id: 'm4', updated_at: new Date().toISOString() })
    const rectFor = (b) => ({ ...placeItem(b, 'm4', { title: 'Nýtt', tags: [] }), w: S.cardW, h })
    // With no box there the card would land on that spot.
    expect(overlaps(rectFor(plain), zoneRect)).toBe(true)
    expect(overlaps(rectFor({ ...plain, zones: [zone] }), zoneRect)).toBe(false)
  })

  it('a card for a module inside a box still lands beside its module', () => {
    const plain = board()
    const m2 = boardRects(plain).modules.get('m2')
    const around = { id: 'z', pos_x: m2.x - 2000, pos_y: m2.y - 2000, w: 6000, h: 6000 }
    expect(placeItem({ ...plain, zones: [around] }, 'm2')).toEqual(placeItem(plain, 'm2'))
  })
})

describe('parseDay', () => {
  const T = '2026-12-07'
  it('takes a later day', () => expect(parseDay('2026-12-08', T)).toBe('2026-12-08'))
  it('refuses today, an earlier day, a wrong shape and a day that does not exist', () => {
    for (const bad of ['2026-12-07', '2026-12-01', '14.12.2026', '2026-2-3', '2026-02-30', '2026-13-01', '2026-12-32', '2026-00-10', '', true]) {
      expect(() => parseDay(bad, T)).toThrow('Dagurinn þarf að vera seinna en í dag (2026-12-07), á forminu ÁÁÁÁ-MM-DD.')
    }
  })
})
describe('normalizeTitle and normalizeReason', () => {
  it('trims', () => expect(normalizeTitle('  Má þetta standa? ')).toBe('Má þetta standa?'))
  it('refuses empty and over 120', () => {
    expect(() => normalizeTitle('  ')).toThrow('Fyrirsögn má ekki vera tóm.')
    expect(() => normalizeTitle('a'.repeat(121))).toThrow('Fyrirsögn má mest vera 120 stafir.')
  })
  it('reason: empty is null, over 80 is refused', () => {
    expect(normalizeReason('  ')).toBeNull()
    expect(normalizeReason(' Bíður RV ')).toBe('Bíður RV')
    expect(() => normalizeReason('a'.repeat(81))).toThrow('Ástæða frestunar má mest vera 80 stafir.')
  })
})
describe('normalizeWaitsFor', () => {
  it('trims and collapses inner whitespace', () => expect(normalizeWaitsFor('  Karen   hjá	Brynju ')).toBe('Karen hjá Brynju'))
  it('refuses empty', () => {
    expect(() => normalizeWaitsFor('   ')).toThrow('--waits-for vantar nafn.')
    expect(() => normalizeWaitsFor('')).toThrow('--waits-for vantar nafn.')
  })
  it('accepts 80 and refuses 81', () => {
    expect(normalizeWaitsFor('a'.repeat(80))).toBe('a'.repeat(80))
    expect(() => normalizeWaitsFor('a'.repeat(81))).toThrow('Nafn þess sem beðið er eftir má mest vera 80 stafir.')
  })
})
describe('actionFields', () => {
  const T = '2026-12-07'
  it('is empty without the flags', () => expect(actionFields({}, T)).toEqual({}))
  it('reads every flag', () => {
    expect(actionFields({ title: ' T ', kind: 'yesno', advice: ' ráð ', snooze: '2026-12-14', 'snooze-reason': 'Bíður RV' }, T))
      .toEqual({ title: 'T', kind: 'yesno', advice: 'ráð', snoozed_until: '2026-12-14', snooze_reason: 'Bíður RV' })
  })
  it('an empty advice clears it', () => expect(actionFields({ advice: '' }, T)).toEqual({ advice: null }))
  it('refuses an unknown kind', () => expect(() => actionFields({ kind: 'maybe' }, T)).toThrow('Óþekkt gerð: maybe. Í boði: check, yesno, text.'))
  it('refuses a reason without a day', () => expect(() => actionFields({ 'snooze-reason': 'x' }, T)).toThrow('--snooze-reason á aðeins við með --snooze.'))
})
describe('doneFields', () => {
  it('a check needs nothing and takes nothing', () => {
    expect(doneFields({ kind: 'check' }, {})).toEqual({})
    expect(() => doneFields({ kind: 'check' }, { answer: 'yes' })).toThrow('--answer á aðeins við já eða nei handtak.')
    expect(() => doneFields({ kind: 'check' }, { text: 'x' })).toThrow('--text á ekki við handtak sem er bara hakað.')
  })
  it('doneFields refuses a yesno without an answer', () => {
    expect(() => doneFields({ kind: 'yesno' }, {})).toThrow('Þetta handtak er já eða nei spurning: gefðu --answer yes eða --answer no.')
    expect(() => doneFields({ kind: 'yesno' }, { answer: 'já' })).toThrow('Þetta handtak er já eða nei spurning: gefðu --answer yes eða --answer no.')
    expect(doneFields({ kind: 'yesno' }, { answer: 'no', text: ' af því ' })).toEqual({ answer: 'no', answer_text: 'af því' })
    expect(doneFields({ kind: 'yesno' }, { answer: 'yes' })).toEqual({ answer: 'yes' })
  })
  it('a text needs text', () => {
    expect(() => doneFields({ kind: 'text' }, {})).toThrow('Þetta handtak biður um svar: gefðu --text "..".')
    expect(() => doneFields({ kind: 'text' }, { text: '  ' })).toThrow('Þetta handtak biður um svar: gefðu --text "..".')
    expect(doneFields({ kind: 'text' }, { text: 'Advania' })).toEqual({ answer_text: 'Advania' })
  })
})

describe('replyTarget', () => {
  const q = (id) => ({ id })
  const thread = [q('aaaaaaaa-0000-4000-8000-000000000001'), q('bbbbbbbb-0000-4000-8000-000000000002')]

  it('no question pending and no --to: a plain message', () => {
    expect(replyTarget([], thread, undefined)).toBeNull()
  })

  it('refuses without --to while a question is pending', () => {
    expect(() => replyTarget([thread[0], thread[1]], thread, undefined)).toThrow(
      'Handtakið bíður svars. Gefðu --to með auðkenni yngstu spurningarinnar sem þú last: #aaaaaaaa, #bbbbbbbb.',
    )
  })

  it('--to takes a prefix of a message in the thread', () => {
    expect(replyTarget([thread[0]], thread, 'aaaaaaaa')).toBe('aaaaaaaa-0000-4000-8000-000000000001')
  })

  // Added after plan E1 (its open item 2): a reply that names a note, a Claude
  // message or an answered question answers nothing.
  it('--to that names a message that is not a pending question is refused', () => {
    expect(() => replyTarget([thread[0]], thread, 'bbbbbbbb')).toThrow(
      'Auðkennið bbbbbbbb er ekki ósvöruð spurning í þræðinum. Ósvaraðar: #aaaaaaaa.',
    )
    expect(() => replyTarget([], thread, 'aaaaaaaa')).toThrow(
      'Engin spurning bíður svars í þessu handtaki, slepptu --to.',
    )
  })

  it('--to that is not in the thread is refused', () => {
    expect(() => replyTarget([thread[0]], thread, 'cccccccc')).toThrow(
      'Auðkennið cccccccc passar ekki við nein skilaboð í þræðinum í verkefninu.',
    )
  })
})

describe('promptOf, parseNeeds, parseHold and guardStart', () => {
  const plans = [
    { id: '7aa5b1f1-0000-4000-8000-000000000001' },
    { id: '877733e1-0000-4000-8000-000000000002' },
    { id: '877733e1-0000-4000-8000-000000000003' },
    { id: 'ef99f797-0000-4000-8000-000000000004' },
  ]

  it('promptOf drops a byte order mark and reads a blank file as no prompt', () => {
    expect(promptOf('\uFEFFLotuheiti: Kennsla\n\nKeyrðu planið.\n')).toBe('Lotuheiti: Kennsla\n\nKeyrðu planið.\n')
    expect(promptOf('Lotuheiti: Kennsla')).toBe('Lotuheiti: Kennsla')
    expect(promptOf('')).toBeNull()
    expect(promptOf('\uFEFF \r\n\t')).toBeNull()
  })

  it('parseNeeds reads short and whole ids, with or without #, and keeps the order given', () => {
    expect(parseNeeds('ef99f797, #7aa5b1f1', plans)).toEqual([plans[3].id, plans[0].id])
    expect(parseNeeds(plans[1].id, plans)).toEqual([plans[1].id])
    expect(parseNeeds('EF99F797', plans)).toEqual([plans[3].id])
  })

  it('parseNeeds reads none as an empty list and names an id once', () => {
    expect(parseNeeds('none', plans)).toEqual([])
    expect(parseNeeds(' None ', plans)).toEqual([])
    expect(parseNeeds('7aa5b1f1,7aa5b1f1-0000', plans)).toEqual([plans[0].id])
  })

  it('parseNeeds knows only the plans of the card', () => {
    expect(() => parseNeeds('0c1d2e3f', plans)).toThrow('--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.')
    expect(() => parseNeeds('7aa5b1f1,0c1d2e3f', plans)).toThrow('--needs: ekkert plan á þessu spjaldi byrjar á 0c1d2e3f.')
  })

  it('parseNeeds refuses a prefix of two plans, a short or odd token and an empty value', () => {
    expect(() => parseNeeds('877733e1', plans)).toThrow('--needs: 877733e1 á við fleiri en eitt plan á spjaldinu.')
    expect(() => parseNeeds('7aa5', plans)).toThrow('--needs: "7aa5" er ekki auðkenni plans (minnst 8 stafir).')
    expect(() => parseNeeds('Plan A', plans)).toThrow('--needs: "plan a" er ekki auðkenni plans (minnst 8 stafir).')
    expect(() => parseNeeds('', plans)).toThrow('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
    expect(() => parseNeeds(' , ', plans)).toThrow('--needs vantar gildi: auðkenni plana með kommu á milli, eða none.')
  })

  it('parseHold reads a reason as one line, none as no hold, and refuses an empty or long one', () => {
    expect(parseHold('  Fable lota\n uppfærir planið fyrst ')).toBe('Fable lota uppfærir planið fyrst')
    expect(parseHold('none')).toBeNull()
    expect(parseHold(' NONE ')).toBeNull()
    expect(parseHold('x'.repeat(80))).toBe('x'.repeat(80))
    expect(() => parseHold(' ')).toThrow('--hold vantar ástæðu, eða none.')
    expect(() => parseHold('x'.repeat(81))).toThrow('Ástæða stöðvunar má mest vera 80 stafir.')
  })

  it('guardStart refuses a waiting or stopped plan unless forced', () => {
    expect(guardStart({ kind: 'open' }, false)).toEqual({ ok: true })
    expect(guardStart({ kind: 'building' }, false)).toEqual({ ok: true })
    expect(guardStart(undefined, false)).toEqual({ ok: true })
    expect(guardStart({ kind: 'waiting', on: ['Plan A', 'Plan B'] }, false)).toEqual({
      ok: false,
      reason: 'Planið bíður eftir Plan A og Plan B. Lotan byrjar of snemma eða á röngu plani: stöðvaðu og segðu Heimi frá. --force aðeins ef hann segir til.',
    })
    expect(guardStart({ kind: 'held', reason: 'Fable lota uppfærir planið fyrst' }, false)).toEqual({
      ok: false,
      reason: 'Planið er stöðvað: Fable lota uppfærir planið fyrst. Lotan á ekki að byrja það: stöðvaðu og segðu Heimi frá. Fable lota tekur stöðvunina af.',
    })
    expect(guardStart({ kind: 'waiting', on: ['Plan A'] }, true)).toEqual({ ok: true })
    expect(guardStart({ kind: 'held', reason: 'Stopp' }, true)).toEqual({ ok: true })
  })

  it('holdRefused refuses a hold on a started plan and lets none through', () => {
    expect(holdRefused('Fable lota uppfærir planið fyrst', 'todo')).toBeNull()
    expect(holdRefused('Stopp', 'building')).toBe('Aðeins plan sem er ekki byrjað má stöðva. Planið er Í byggingu.')
    expect(holdRefused('Stopp', 'done')).toBe('Aðeins plan sem er ekki byrjað má stöðva. Planið er Lokið.')
    expect(holdRefused(null, 'building')).toBeNull()
  })
})
