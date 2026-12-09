import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  BAD_STORAGE_PATH,
  BODY_WARN_CHARS,
  MIRROR_MAX_BYTES,
  boardWarnings,
  bodyWarnings,
  fetchablePath,
  itemSlug,
  itemsToMirror,
  mirrorTargets,
  planMirror,
  pointerJson,
  renderItemMd,
  renderSagaMd,
  safeFileName,
  storagePathOk,
} from './mirror.mjs'
import { executeMirror, listFolders, readExisting, resolveInside, syncReport } from './sync.mjs'
import { storageSafeName } from './write.mjs'
import { statusMarkdown } from './format.mjs'

const NOW = Date.parse('2026-10-31T12:00:00Z')
const MB = 1024 * 1024

const C = { id: 'p-c', user_id: 'u-c', short: 'C', display_name: 'Claude', is_service: true, project_id: 'pr' }
const H = { id: 'p-h', user_id: 'u-h', short: 'H', display_name: 'Heimir', is_service: false, project_id: 'pr' }
const A = { id: 'p-a', user_id: 'u-a', short: 'Á', display_name: 'Árni', is_service: false, project_id: 'pr' }
const participants = [H, A, C]

function item(id, extra = {}) {
  return {
    id,
    created_at: '2026-10-01T09:00:00+00:00',
    project_id: 'pr',
    module_id: null,
    title: `Verk ${id}`,
    summary: null,
    body: null,
    status: 'new',
    waiting_on: null,
    tags: [],
    pos_x: 0,
    pos_y: 0,
    source_ref: null,
    next_step: null,
    next_prompt: null,
    created_by: 'u-h',
    updated_by: null,
    updated_at: '2026-10-30T10:00:00+00:00',
    closed_at: null,
    ...extra,
  }
}

// A stable uuid per file id, so fixture paths look like real uploads.
function uuidFor(id) {
  const h = createHash('md5').update(String(id)).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

function sp(itemId, id, name, project = 'pr') {
  return `${project}/${itemId}/${uuidFor(id)}_${storageSafeName(name)}`
}

function file(id, itemId, name, size, extra = {}) {
  return {
    id,
    created_at: '2026-10-02T09:00:00+00:00',
    project_id: 'pr',
    item_id: itemId,
    name,
    storage_path: sp(itemId, id, name),
    size,
    mime: null,
    repo_path: null,
    uploaded_by: 'u-a',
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

function sha(text) {
  return createHash('sha256').update(text).digest('hex')
}

// A full item with every kind of row, for renderItemMd and the fs tests.
const ITEM_ID = 'a1b2c3d4-0000-4000-8000-000000000001'
const PLAN_ID = 'b1000000-0000-4000-8000-000000000001'
function fullBoard() {
  const it = item(ITEM_ID, {
    title: 'Efnaskrá A og B: endurhönnun',
    summary: 'Árni sendi drög.\nClaude greindi.',
    body: 'Lína eitt\r\nLína tvö\u001b[31m rauð\u0007',
    status: 'waiting',
    waiting_on: 'u-h',
    module_id: 'm-1',
    tags: ['efnaskra', 'honnun'],
    keywords: ['Social Media', 'efni'],
    source_ref: 'WhatsApp 2026-10-29',
    next_step: 'Heimir velur útgáfu.',
    next_prompt: 'Lestu docs/huginn og ```haltu áfram```',
  })
  return board([it], {
    modules: [{ id: 'm-1', slug: 'efnaskra', name: 'Efnaskrá', project_id: 'pr' }],
    plans: [
      { id: 'b2000000-0000-4000-8000-000000000002', item_id: ITEM_ID, name: 'Plan B', path: null, status: 'todo', position: 1 },
      { id: PLAN_ID, item_id: ITEM_ID, name: 'Plan A', path: 'docs/plan-a.md', status: 'building', position: 0 },
    ],
    rulings: [
      { id: 'r2', plan_id: PLAN_ID, code: 'R2', body: 'Seinni', cost: null, reversed: true, created_at: '2026-10-05T00:00:00Z' },
      { id: 'r1', plan_id: PLAN_ID, code: 'R1', body: 'Engin ný tafla', cost: 'Lítill', reversed: false, created_at: '2026-10-04T00:00:00Z' },
    ],
    actions: [
      { id: 'c2000000-done', item_id: ITEM_ID, body: 'Keyra SQL', owner: 'u-h', payload: 'select 1;', done_at: '2026-10-06T00:00:00Z', done_by: 'u-h', created_at: '2026-10-03T00:00:00Z' },
      { id: 'c1000000-open', item_id: ITEM_ID, body: 'Samþykkja', owner: 'u-h', payload: null, done_at: null, done_by: null, created_at: '2026-10-04T00:00:00Z' },
    ],
    questions: [
      { id: 'd2000000-q', item_id: ITEM_ID, body: 'Hvaða litur?', asked_by: 'u-c', asked_to: 'u-a', answer: 'Blár', answered_by: 'u-a', answered_at: '2026-10-07T00:00:00Z', created_at: '2026-10-06T00:00:00Z' },
      { id: 'd1000000-q', item_id: ITEM_ID, body: 'Hvaða leturgerð?', asked_by: 'u-c', asked_to: 'u-h', answer: null, answered_by: null, answered_at: null, created_at: '2026-10-08T00:00:00Z' },
    ],
    files: [
      file('f1000000-0001', ITEM_ID, 'drog.md', 120, { note: 'Drög Árna, fyrir Claude' }),
      file('f2000000-0002', ITEM_ID, 'upptaka.mp4', 12 * MB, { mime: 'video/mp4' }),
      file('f3000000-0003', ITEM_ID, 'skyrsla.pdf', 5000, { repo_path: 'docs/skyrsla.pdf' }),
    ],
    comments: [
      { id: 'k1000000-0001', item_id: ITEM_ID, module_id: null, body: 'Drögin eru komin.\n\nSjá skrána.', user_id: 'u-a', created_at: '2026-10-09T10:00:00Z', project_id: 'pr' },
      { id: 'k2000000-0002', item_id: ITEM_ID, module_id: null, body: 'Takk, les í dag.', user_id: 'u-h', created_at: '2026-10-09T11:00:00Z', project_id: 'pr' },
    ],
  })
}

function renderFull(data) {
  const it = data.items[0]
  const targets = mirrorTargets(data, NOW)
  const t = targets.find((x) => x.source === 'item.md')
  return { md: t.content, it, data }
}

describe('itemSlug', () => {
  it('maps Icelandic letters and ends with the id prefix', () => {
    const slug = itemSlug({ id: 'abcdef123456', title: 'Efnaskrá A og B: endurhönnun' })
    expect(slug.startsWith('efnaskra-a-og-b-endurhonnun-')).toBe(true)
    expect(slug).toBe('efnaskra-a-og-b-endurhonnun-abcdef')
  })

  it('maps þ, æ, ð, ö, ý, é, ú, í and capitals', () => {
    expect(itemSlug({ id: '123456789', title: 'ÞÆÐÖ Ýé úí' })).toBe('thaedo-ye-ui-123456')
  })

  it('collapses and trims dashes, other characters become dashes', () => {
    expect(itemSlug({ id: 'aaaaaa', title: '  --Hæ!! (v2) ü  ' })).toBe('hae-v2-aaaaaa')
  })

  it('caps the base at 60 characters before the suffix', () => {
    const slug = itemSlug({ id: '0123456789', title: 'a'.repeat(59) + ' bbbbbbb' })
    const base = slug.slice(0, -'-012345'.length)
    expect(base.length).toBeLessThanOrEqual(60)
    expect(base.endsWith('-')).toBe(false)
    expect(slug.endsWith('-012345')).toBe(true)
  })

  it('is only the id prefix when the title has no usable characters', () => {
    expect(itemSlug({ id: 'ABCDEF99', title: '!!!' })).toBe('abcdef')
  })
})

describe('safeFileName', () => {
  it('never keeps a path separator or a parent reference', () => {
    for (const bad of ['../../x', 'a/b', 'a\\b', '..', '.', '/etc/passwd', 'C:\\x']) {
      const safe = safeFileName(bad)
      expect(safe).not.toMatch(/[\\/]/)
      expect(safe).not.toBe('..')
      expect(safe).not.toBe('.')
      expect(safe.startsWith('.')).toBe(false)
    }
    expect(safeFileName('a/b')).toBe('a_b')
  })

  it('replaces Windows reserved characters and strips control characters', () => {
    expect(safeFileName('a<b>c:d"e|f?g*h.txt')).toBe('a_b_c_d_e_f_g_h.txt')
    expect(safeFileName('x\u0000y\u001b\u009bz.md')).toBe('xyz.md')
  })

  it('guards Windows device names, trailing dots and leading dots', () => {
    expect(safeFileName('con.txt')).toBe('_con.txt')
    expect(safeFileName('NUL')).toBe('_NUL')
    expect(safeFileName('lpt1.log')).toBe('_lpt1.log')
    expect(safeFileName('console.txt')).toBe('console.txt')
    expect(safeFileName('skra. . ')).toBe('skra')
    expect(safeFileName('.gitignore')).toBe('_gitignore')
  })

  it('keeps Icelandic letters and gives a name for empty input', () => {
    expect(safeFileName('Efnaskrá þróun.pdf')).toBe('Efnaskrá þróun.pdf')
    expect(safeFileName('')).toBe('skra')
    expect(safeFileName('///')).toBe('___')
  })

  it('caps long names and keeps the extension', () => {
    const safe = safeFileName('x'.repeat(300) + '.pdf')
    expect(safe.length).toBeLessThanOrEqual(100)
    expect(safe.endsWith('.pdf')).toBe(true)
  })
})

describe('itemsToMirror', () => {
  it('keeps board items and done items closed in the last 30 days, never dropped', () => {
    const items = [
      item('open', { status: 'building' }),
      item('done-new', { status: 'done', closed_at: '2026-10-20T00:00:00Z' }),
      item('done-old', { status: 'done', closed_at: '2026-09-30T11:59:59Z' }),
      item('dropped', { status: 'dropped', closed_at: '2026-10-30T00:00:00Z' }),
    ]
    expect(itemsToMirror(board(items), NOW).map((i) => i.id)).toEqual(['open', 'done-new'])
  })
})

describe('bodyWarnings', () => {
  it('warns for an open item whose description is over 15000 characters, with the short id and the length', () => {
    const data = board([
      item('aaaaaaaa-long', { body: 'x'.repeat(BODY_WARN_CHARS + 1) }),
      item('bbbbbbbb-edge', { body: 'x'.repeat(BODY_WARN_CHARS) }),
      item('cccccccc-done', { status: 'done', closed_at: '2026-10-30T00:00:00Z', body: 'x'.repeat(BODY_WARN_CHARS + 1) }),
    ])
    expect(bodyWarnings(data, NOW)).toEqual([
      'Lýsing verks #aaaaaaaa er 15001 stafir, viðmiðið er 15000. Styttu kafla um lokin plön í eina línu með slóð á framvinduskjalið.',
    ])
  })
})

describe('planMirror', () => {
  it('writes item.md, the small file, a pointer for a 12 MB mp4 and STATUS.md on an empty folder', () => {
    const plan = planMirror(fullBoard(), new Map(), { now: NOW })
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    expect(plan.map((e) => [e.path, e.action])).toEqual([
      [`${slug}/item.md`, 'write'],
      [`${slug}/saga.md`, 'write'],
      [`${slug}/drog.md`, 'write'],
      [`${slug}/upptaka.mp4.pointer.json`, 'pointer'],
      ['STATUS.md', 'write'],
    ])
    expect(plan[3].source.id).toBe('f2000000-0002')
    // repo_path files are not copied.
    expect(plan.some((e) => e.path.includes('skyrsla'))).toBe(false)
  })

  it('a picture in a message is neither listed nor copied', () => {
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    const data = fullBoard()
    data.files.push(file('f9000000-0009', ITEM_ID, 'skjaskot-2026-12-08-1432.png', 2048, { comment_id: 'k1000000-0001' }))
    const plan = planMirror(data, new Map(), { now: NOW })
    expect(plan.map((e) => [e.path, e.action])).toEqual([
      [`${slug}/item.md`, 'write'],
      [`${slug}/saga.md`, 'write'],
      [`${slug}/drog.md`, 'write'],
      [`${slug}/upptaka.mp4.pointer.json`, 'pointer'],
      ['STATUS.md', 'write'],
    ])
    const listed = plan[0].content.indexOf('## Skrár')
    expect(listed).toBeGreaterThanOrEqual(0)
    expect(plan[0].content.slice(listed)).not.toContain('skjaskot')
    const only = fullBoard()
    only.files = [file('f9000000-0009', ITEM_ID, 'skjaskot-2026-12-08-1432.png', 2048, { comment_id: 'k1000000-0001' })]
    const alone = planMirror(only, new Map(), { now: NOW })
    expect(alone.find((e) => e.path.endsWith('/item.md')).content).not.toContain('## Skrár')
  })

  it('skips rendered files with the same sha, Storage files with the same size and pointers with the same storage_path', () => {
    const data = fullBoard()
    const first = planMirror(data, new Map(), { now: NOW })
    const existing = new Map()
    for (const e of first) {
      if (e.content !== undefined) existing.set(e.path, { size: Buffer.byteLength(e.content), sha256: sha(e.content) })
      else if (e.action === 'pointer') existing.set(e.path, { size: 10, pointerStoragePath: e.source.storage_path })
      else existing.set(e.path, { size: e.source.size })
    }
    const second = planMirror(data, existing, { now: NOW })
    expect(second.map((e) => e.action)).toEqual(['skip', 'skip', 'skip', 'skip', 'skip'])
  })

  it('rewrites a rendered file whose sha differs and a Storage file whose size differs', () => {
    const data = fullBoard()
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    const existing = new Map([
      [`${slug}/item.md`, { size: 5, sha256: sha('old') }],
      [`${slug}/drog.md`, { size: 119 }],
      [`${slug}/upptaka.mp4.pointer.json`, { size: 10, pointerStoragePath: 'pr/other' }],
    ])
    const plan = planMirror(data, existing, { now: NOW })
    expect(plan.slice(0, 4).map((e) => e.action)).toEqual(['write', 'write', 'write', 'pointer'])
  })

  it('uses size only: exactly 10 MB gets a pointer, one byte less is written whatever the type', () => {
    const it = item('i1')
    const data = board([it], {
      files: [file('f-a', 'i1', 'a.zip', MIRROR_MAX_BYTES - 1), file('f-b', 'i1', 'b.txt', MIRROR_MAX_BYTES)],
    })
    const plan = planMirror(data, new Map(), { now: NOW })
    expect(plan.map((e) => [e.path.split('/').pop(), e.action])).toEqual([
      ['item.md', 'write'],
      ['a.zip', 'write'],
      ['b.txt.pointer.json', 'pointer'],
      ['STATUS.md', 'write'],
    ])
  })

  it('gives the later file of a name collision the id suffix, also case insensitively and against item.md', () => {
    const it = item('i1')
    const data = board([it], {
      files: [
        file('bbbbbb-2', 'i1', 'Mynd.png', 10, { created_at: '2026-10-03T00:00:00Z' }),
        file('aaaaaa-1', 'i1', 'mynd.png', 10, { created_at: '2026-10-02T00:00:00Z' }),
        file('cccccc-3', 'i1', 'item.md', 10),
        file('dddddd-4', 'i1', 'a/b', 10),
        file('eeeeee-5', 'i1', 'a_b', 10, { created_at: '2026-10-09T00:00:00Z' }),
      ],
    })
    const names = planMirror(data, new Map(), { now: NOW }).map((e) => e.path)
    expect(names).toEqual([
      'verk-i1-i1/item.md',
      'verk-i1-i1/mynd.png',
      'verk-i1-i1/item-cccccc.md',
      'verk-i1-i1/a_b',
      'verk-i1-i1/Mynd-bbbbbb.png',
      'verk-i1-i1/a_b-eeeeee',
      'STATUS.md',
    ])
  })

  it('keeps every path inside the out folder for hostile names and titles', () => {
    const it = item('../../evil', { title: '../../../etc' })
    const data = board([it], {
      files: [file('f1', '../../evil', '../../x', 10), file('f2', '../../evil', '..', 10), file('f3', '../../evil', 'aux', 10)],
    })
    for (const e of planMirror(data, new Map(), { now: NOW })) {
      expect(e.path).toMatch(/^(STATUS\.md|[a-z0-9-]+\/[^/\\]+)$/)
      expect(e.path.split('/')).not.toContain('..')
    }
  })

  it('accepts only the exact upload shape after the project and item prefix', () => {
    const P = 'd4c3b2a1-1111-4222-8333-444455556666'
    const I = 'a1b2c3d4-0000-4000-8000-000000000001'
    const U = '0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e'
    const ok = (tail) => storagePathOk({ storage_path: `${P}/${I}/${tail}` }, P, I)
    expect(ok(`${U}_Efnaskra_throun_v2.pdf`)).toBe(true)
    expect(ok(`${U}_${storageSafeName('Efnaskrá þróun (lokaútgáfa).pdf')}`)).toBe(true)
    for (const tail of [
      '%2e%2e',
      `${U}_%2e%2e`,
      `${U}_a%2fb`,
      `${U}_x?y`,
      `${U}_x#y`,
      `${U}_a/${U}_b`,
      `${U}/${U}_b`,
      `${U}_a\\b`,
      `${U}_`,
      `${U}_a b`,
      `${U}_á.pdf`,
      `${U}_x\n`,
      'x.pdf',
      '..',
      '',
      `../${U}_x`,
      `${U.slice(0, -1)}_x`,
    ]) {
      expect(ok(tail), tail).toBe(false)
    }
    // The prefix must be this project and this item.
    expect(storagePathOk({ storage_path: `${P}/${U}/${U}_x` }, P, I)).toBe(false)
    expect(storagePathOk({ storage_path: `${U}/${I}/${U}_x` }, P, I)).toBe(false)
  })

  describe('fetchablePath', () => {
    const TAIL = '0f8e0c1a-1111-4222-8333-944445555666_skjaskot.png'
    const row = { item_id: 'i1', storage_path: `p1/i1/${TAIL}` }
    it("a row in its own card's folder gives its path", () => {
      expect(fetchablePath(row, 'p1')).toBe(`p1/i1/${TAIL}`)
    })
    it("a row in another project's folder is refused", () => {
      expect(() => fetchablePath(row, 'p2')).toThrow(BAD_STORAGE_PATH)
    })
    it("a row in another card's folder is refused", () => {
      expect(() => fetchablePath({ item_id: 'i1', storage_path: `p1/i2/${TAIL}` }, 'p1')).toThrow(BAD_STORAGE_PATH)
    })
    it('a row without a card is refused', () => {
      expect(() => fetchablePath({ ...row, item_id: null }, 'p1')).toThrow(BAD_STORAGE_PATH)
    })
  })

  it('never downloads a file whose storage_path is outside the project and item folder', () => {
    const it = item('i1')
    const data = board([it], {
      files: [
        file('f1', 'i1', 'annad.pdf', 10, { storage_path: 'other-project/i1/f1_annad.pdf' }),
        file('f2', 'i1', 'annad-verk.pdf', 10, { storage_path: 'pr/other-item/f2_x.pdf' }),
        file('f3', 'i1', 'upp.pdf', 10, { storage_path: 'pr/i1/../../other-project/x/f3.pdf' }),
        file('f4', 'i1', 'gott.pdf', 10),
        file('f5', 'i1', 'stort.mp4', 12 * MB, { storage_path: 'pr2/i1/f5.mp4' }),
      ],
    })
    expect(storagePathOk({ storage_path: sp('i1', 'x', 'x.pdf') }, 'pr', 'i1')).toBe(true)
    expect(storagePathOk({ storage_path: sp('i10', 'x', 'x.pdf') }, 'pr', 'i1')).toBe(false)
    const plan = planMirror(data, new Map(), { now: NOW })
    expect(plan.map((e) => [e.path.split('/').pop(), e.action])).toEqual([
      ['item.md', 'write'],
      ['annad.pdf', 'fail'],
      ['annad-verk.pdf', 'fail'],
      ['upp.pdf', 'fail'],
      ['gott.pdf', 'write'],
      ['stort.mp4', 'fail'],
      ['STATUS.md', 'write'],
    ])
    expect(plan[1].reason).toBe(BAD_STORAGE_PATH)
    expect(plan[0].content).toContain('- annad.pdf #f1, 10 bæti: ekki sótt, Storage slóðin er utan verksins')
  })

  it('reuses a local folder with the same id suffix after a title change, the slug folder winning, else lexical first', () => {
    const it = item('abcdef99', { title: 'Nýr titill' })
    const data = board([it])
    const paths = (folders) => planMirror(data, new Map(), { now: NOW, folders }).map((e) => e.path)
    expect(paths([])).toEqual(['nyr-titill-abcdef/item.md', 'STATUS.md'])
    expect(paths(['gamall-titill-abcdef'])).toEqual(['gamall-titill-abcdef/item.md', 'STATUS.md'])
    expect(paths(['b-abcdef', 'a-abcdef'])).toEqual(['a-abcdef/item.md', 'STATUS.md'])
    expect(paths(['a-abcdef', 'nyr-titill-abcdef'])).toEqual(['nyr-titill-abcdef/item.md', 'STATUS.md'])
    expect(paths(['abcdef9', 'x-abcdeg'])).toEqual(['nyr-titill-abcdef/item.md', 'STATUS.md'])
  })

  it('renders a last item.md without files for an item that left the mirror set but has a folder', () => {
    const it = item('i1', { status: 'dropped', closed_at: '2026-10-30T00:00:00Z' })
    const old = item('i2', { status: 'done', closed_at: '2026-08-01T00:00:00Z' })
    const data = board([it, old], { files: [file('f1', 'i1', 'mynd.png', 10)] })
    const none = planMirror(data, new Map(), { now: NOW, folders: [] })
    expect(none.map((e) => e.path)).toEqual(['STATUS.md'])
    const plan = planMirror(data, new Map(), { now: NOW, folders: ['verk-i1-i1', 'verk-i2-i2'] })
    expect(plan.map((e) => [e.path, e.action])).toEqual([
      ['verk-i1-i1/item.md', 'write'],
      ['verk-i2-i2/item.md', 'write'],
      ['STATUS.md', 'write'],
    ])
    expect(plan[0].content).toContain('- Staða: Hætt við')
    expect(plan[1].content).toContain('- Staða: Lokið')
  })

  it('mirrors no dropped item and lists STATUS.md last with statusMarkdown content', () => {
    const data = board([item('x', { status: 'dropped', closed_at: '2026-10-30T00:00:00Z' })])
    const plan = planMirror(data, new Map(), { now: NOW })
    expect(plan.map((e) => e.path)).toEqual(['STATUS.md'])
    expect(plan[0].content).toBe('# Staða: Metta\n\nEkkert opið verk.\n')
  })
})

const PIC_ID = 'f1aaaaaa-0000-4000-8000-000000000001'
const pic = (commentId, extra = {}) => ({
  id: PIC_ID,
  name: 'skjaskot-2026-12-08-1432.png',
  comment_id: commentId,
  item_id: ITEM_ID,
  project_id: 'pr',
  size: 2048,
  mime: 'image/png',
  storage_path: `pr/${ITEM_ID}/x_skjaskot.png`,
  created_at: '2026-12-08T14:32:00+00:00',
  ...extra,
})

describe('renderItemMd', () => {
  it('renders the chat in time order after the questions and before the files', () => {
    const data = fullBoard()
    data.comments = [
      { id: 'k2', item_id: ITEM_ID, module_id: null, body: 'Já, taktu hann með.', user_id: 'u-h', created_at: '2026-10-31T11:42:00Z', project_id: 'pr' },
      { id: 'k1', item_id: ITEM_ID, module_id: null, body: 'Fyrsta brief\r\nkemur á morgun', user_id: 'u-a', created_at: '2026-10-31T11:20:00Z', project_id: 'pr' },
      { id: 'k3', item_id: 'other', module_id: null, body: 'annað verk', user_id: 'u-a', created_at: '2026-10-31T12:00:00Z', project_id: 'pr' },
    ]
    const { md } = renderFull(data)
    const chat = md.indexOf('## Spjall')
    expect(chat).toBeGreaterThan(md.indexOf('## Spurningar'))
    expect(chat).toBeLessThan(md.indexOf('## Skrár'))
    expect(md).toContain('- 2026-10-31T11:20:00.000Z Árni (Á): Fyrsta brief\n  kemur á morgun\n- 2026-10-31T11:42:00.000Z Heimir (H): Já, taktu hann með.')
    expect(md).not.toContain('annað verk')
  })
  it('the card chat prints a picture the same way', () => {
    const data = fullBoard()
    data.comments = [{ id: 'k1', item_id: ITEM_ID, module_id: null, action_id: null, body: 'Mynd úr göngu', user_id: 'u-h', created_at: '2026-12-08T14:30:00Z', project_id: 'pr' }]
    data.files.push(pic('k1'))
    const { md } = renderFull(data)
    const chat = md.slice(md.indexOf('## Spjall'))
    expect(chat).toContain('Heimir (H): Mynd úr göngu\n  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa\n')
  })
  it('a printed picture is still no file of the card', () => {
    const data = fullBoard()
    data.files = []
    data.comments = [{ id: 'k1', item_id: ITEM_ID, module_id: null, action_id: null, body: 'Mynd úr göngu', user_id: 'u-h', created_at: '2026-12-08T14:30:00Z', project_id: 'pr' }]
    data.files.push(pic('k1'))
    const { md } = renderFull(data)
    expect(md).not.toContain('## Skrár')
    const paths = planMirror(data, new Map(), { now: NOW }).map((e) => e.path)
    expect(paths.some((p) => /skjaskot|\.png|pointer/.test(p))).toBe(false)
  })
  it('has no Leitarorð line without keywords', () => {
    const data = fullBoard()
    data.items[0].keywords = []
    expect(renderFull(data).md).not.toContain('Leitarorð')
  })
  it('has no Spjall section without comments', () => {
    const data = fullBoard()
    data.comments = []
    expect(renderFull(data).md).not.toContain('## Spjall')
  })
  it('writes an empty line, not two spaces, for a blank line inside a message', () => {
    const { md } = renderFull(fullBoard())
    expect(md).toContain('- 2026-10-09T10:00:00.000Z Árni (Á): Drögin eru komin.\n\n  Sjá skrána.\n- 2026-10-09T11:00:00.000Z Heimir (H): Takk, les í dag.')
    expect(md).not.toMatch(/^ +$/m)
  })
  it('a replaced file carries its update stamp, an untouched one is unchanged', () => {
    const data = fullBoard()
    data.files.push(file('f4000000-0004', ITEM_ID, 'plan.md', 300, { repo_path: 'docs/plan.md', updated_at: '2026-11-03T07:55:28.517Z' }))
    const { md } = renderFull(data)
    expect(md).toContain('í repoinu, docs/plan.md (uppfært 2026-11-03T07:55:28.517Z)')
    expect(md).toContain('í repoinu, docs/skyrsla.pdf\n')
    expect(md).not.toMatch(/docs\/skyrsla\.pdf \(uppfært/)
  })

  it('gives the same output twice and for shuffled input rows', () => {
    const data = fullBoard()
    const a = renderFull(data).md
    const b = renderFull(fullBoard()).md
    const shuffled = fullBoard()
    for (const key of ['plans', 'rulings', 'actions', 'questions', 'files', 'comments']) shuffled[key].reverse()
    expect(a).toBe(b)
    expect(renderFull(shuffled).md).toBe(a)
  })

  it('is called with the brief signature and returns the same text as the mirror', () => {
    const data = fullBoard()
    const it = data.items[0]
    const direct = renderItemMd(it, data.plans, data.actions, data.questions, data.rulings, participants, {
      module: data.modules[0],
      files: mirrorTargets(data, NOW).find((t) => t.source === 'item.md').files,
      comments: data.comments,
      today: '2026-10-31',
    })
    expect(direct).toBe(renderFull(data).md)
  })

  it('renders every part with ISO dates, LF endings and no control characters', () => {
    const md = renderFull(fullBoard()).md
    expect(md.endsWith('\n')).toBe(true)
    expect(md).not.toMatch(/\r/)
    expect(md).not.toMatch(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/)
    for (const part of [
      '# Efnaskrá A og B: endurhönnun',
      'Staða: Bíður',
      'Bíður eftir: Heimir (H)',
      'Módúll: Efnaskrá (efnaskra)',
      'Merki: efnaskra, honnun',
      'Leitarorð: Social Media, efni',
      'Stofnað: 2026-10-01T09:00:00.000Z',
      '## Hvar erum við',
      'Árni sendi drög.\nClaude greindi.',
      'Lína eitt\nLína tvö[31m rauð',
      '## Næsta skref',
      'Heimir velur útgáfu.',
      'Uppruni: WhatsApp 2026-10-29',
      '- R1 (kostnaður: Lítill): Engin ný tafla',
      '- R2 (snúið við): Seinni',
      'Spurning #d1000000, ósvöruð',
      'Svar frá Árni (Á), 2026-10-07T00:00:00.000Z:',
      'Blár',
      'drog.md #f1000000 (Drög Árna, fyrir Claude), 120 bæti: afrit í möppunni, drog.md',
      'upptaka.mp4 #f2000000, 12582912 bæti: í Storage, bendiskrá upptaka.mp4.pointer.json',
      'skyrsla.pdf #f3000000, 5000 bæti: í repoinu, docs/skyrsla.pdf',
    ]) {
      expect(md).toContain(part)
    }
    // Plans by position, open actions before done ones, questions by time.
    expect(md.indexOf('### Plan A')).toBeLessThan(md.indexOf('### Plan B'))
    expect(md.indexOf('#c1000000, opið')).toBeLessThan(md.indexOf('#c2000000, lokið'))
    expect(md.indexOf('#d2000000')).toBeLessThan(md.indexOf('#d1000000'))
  })

  it('fences the next prompt and the payload of an open action with a fence longer than any backtick run inside', () => {
    const data = fullBoard()
    data.actions[1].payload = 'select 2;'
    const md = renderFull(data).md
    expect(md).toContain('````text\nLestu docs/huginn og ```haltu áfram```\n````')
    expect(md).toContain('```text\nselect 2;\n```')
  })

  it('cannot be broken by a title with newlines', () => {
    const data = board([item('i1', { title: 'Titill\n# Falskur kafli' })])
    const md = mirrorTargets(data, NOW).find((t) => t.source === 'item.md').content
    expect(md.split('\n')[0]).toBe('# Titill # Falskur kafli')
  })
})

describe('the order of plans in item.md', () => {
  const it1 = item('i1', { status: 'ready' })
  const pl = (id, extra = {}) => ({
    id: `${id}000000-0000-4000-8000-000000000000`, item_id: 'i1', project_id: 'pr', name: `Plan ${id[0].toUpperCase()}: efni`,
    path: null, status: 'todo', position: 0, created_at: '2026-12-09T09:00:00+00:00', prompt: null, needs: [], ...extra,
  })
  const A = pl('aa', { position: 0, prompt: 'Lotuheiti: a\n\nLEYNDUR TEXTI A' })
  const B = pl('bb', { position: 1, prompt: 'Lotuheiti: b' })
  const C = pl('cc', { position: 2, prompt: 'Lotuheiti: c', needs: [A.id, B.id] })
  const render = (plans) => renderItemMd(it1, plans, [], [], [], participants)

  it('prints the line, the state of each todo plan and where its prompt is', () => {
    const md = render([A, B, C])
    expect(md).toContain('## Plön\n\nMá byggja núna, samhliða: Plan A og Plan B.\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Á eftir\n- Röð: má byggja núna\n- Prompt: skráð, huginn plan prompt aa000000\n')
    expect(md).toContain('### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Röð: bíður Plan A og Plan B\n- Prompt: skráð, huginn plan prompt cc000000\n')
  })

  it('never prints the prompt text', () => {
    expect(render([A, B, C])).not.toContain('LEYNDUR TEXTI A')
  })

  it('a building plan has no order line, and the line says beside when one plan is open', () => {
    const md = render([{ ...A, status: 'building' }, B, C])
    expect(md).toContain('## Plön\n\nMá byggja núna, samhliða því sem er í byggingu: Plan B.\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Í byggingu\n- Prompt: skráð, huginn plan prompt aa000000\n')
  })

  it('one open plan and nothing building', () => {
    const md = render([{ ...A, status: 'done' }, { ...B, status: 'done' }, C])
    expect(md).toContain('## Plön\n\nMá byggja núna: Plan C.\n\n### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Röð: má byggja núna\n')
    expect(md).not.toContain('huginn plan prompt aa000000')
  })

  it('a card that does not use the order gains only the id line', () => {
    const md = render([{ ...A, prompt: null }, { ...B, prompt: null }])
    expect(md).toContain('## Plön\n\n### Plan A: efni\n\n- Auðkenni: aa000000\n- Staða: Á eftir\n\n### Plan B: efni\n\n- Auðkenni: bb000000\n- Staða: Á eftir\n')
    expect(md).not.toContain('Má byggja núna')
    expect(md).not.toContain('Röð:')
    expect(md).not.toContain('Prompt:')
  })

  it('a stopped plan says why and offers no order line', () => {
    const md = render([{ ...A, status: 'done' }, { ...B, status: 'done' }, { ...C, hold: 'Fable lota uppfærir planið fyrst' }])
    expect(md).toContain('## Plön\n\n### Plan C: efni\n\n- Auðkenni: cc000000\n- Staða: Á eftir\n- Stöðvað: Fable lota uppfærir planið fyrst\n- Prompt: skráð, huginn plan prompt cc000000\n')
    expect(md).not.toContain('Má byggja núna')
    expect(md).not.toContain('Röð:')
  })

  it('an open plan without a prompt says the prompt is missing and is not in the line', () => {
    const md = render([A, { ...B, prompt: null }, C])
    expect(md).toContain('## Plön\n\nMá byggja núna: Plan A.\n\n')
    expect(md).toContain('### Plan B: efni\n\n- Auðkenni: bb000000\n- Staða: Á eftir\n- Röð: má byggja núna\n- Prompt: vantar\n')
  })

  it('a plan name with a line break stays on one line in the order lines', () => {
    const P = { ...A, name: 'Plan A\nfalið: efni' }
    const Q = pl('bb', { position: 1, prompt: 'Lotuheiti: b', needs: [P.id], name: 'Plan B: efni' })
    const md = render([P, Q])
    expect(md).toContain('- Röð: bíður Plan A falið\n')
    expect(md).not.toContain('bíður Plan A\n')
  })

  it('saga.md keeps its plan block as it was', () => {
    const saga = renderSagaMd(it1, [{ ...A, status: 'done' }], [], [], participants)
    expect(saga).toContain('### Plan A: efni\n\n- Staða: Lokið\n')
    expect(saga).not.toContain('Auðkenni: aa000000')
  })
})

describe('the thread of an action', () => {
  const AID = 'e1000000-open'
  const DID = 'e2000000-done'
  const msg = (id, extra) => ({ id, item_id: ITEM_ID, module_id: null, action_id: null, body: 'x', user_id: 'u-h', created_at: '2026-12-07T10:00:00Z', project_id: 'pr', asks: false, reply_to: null, ...extra })
  const threadBoard = (answered = false) => {
    const data = fullBoard()
    data.actions = [
      { id: AID, item_id: ITEM_ID, body: 'Hvaðan á pósturinn að fara?', owner: 'u-h', payload: null, done_at: null, done_by: null, created_at: '2026-12-07T09:00:00Z' },
      { id: DID, item_id: ITEM_ID, body: 'Lokið handtak', owner: 'u-h', payload: 'select 1;', done_at: '2026-12-07T12:00:00Z', done_by: 'u-h', handled_at: null, created_at: '2026-12-06T09:00:00Z' },
    ]
    data.comments = [
      msg('c1', { action_id: AID, asks: true, body: 'Úr hallo@ eða mínu eigin?', created_at: '2026-12-07T10:01:00Z' }),
      ...(answered ? [msg('c2', { action_id: AID, user_id: 'u-c', body: 'Úr hallo@.\nÖnnur lína svarsins.', created_at: '2026-12-07T10:03:00Z' })] : []),
    ]
    return data
  }
  const itemMd = (data) => renderFull(data).md
  const sagaOf = (data) => mirrorTargets(data, NOW).find((t) => t.source === 'saga.md')

  it('Spjall leaves out action messages', () => {
    const data = threadBoard()
    data.comments.push(msg('k9', { body: 'Kortaspjall', created_at: '2026-12-07T09:30:00Z' }))
    const md = itemMd(data)
    const chat = md.slice(md.indexOf('## Spjall'))
    expect(chat).toContain('Kortaspjall')
    expect(chat.match(/^- 2026/gm)).toHaveLength(1)
    expect(chat).not.toContain('Úr hallo@ eða mínu eigin?')
  })

  it('an open action prints its thread and the Spurt line', () => {
    const md = itemMd(threadBoard())
    expect(md).toContain('- Spurt: bíður svars Claude')
    expect(md).toContain('Spjall í handtakinu:\n\n- 2026-12-07T10:01:00.000Z Heimir (H) (spurning) #c1: Úr hallo@ eða mínu eigin?\n')
  })

  it('an answered action has the thread but no Spurt line', () => {
    const md = itemMd(threadBoard(true))
    expect(md).not.toContain('Spurt: bíður svars Claude')
    expect(md).toContain('- 2026-12-07T10:03:00.000Z Claude (C): Úr hallo@.\n')
    expect(md).toContain('Úr hallo@ eða mínu eigin?\n- 2026')
  })

  it('a multi line message is indented like the card chat', () => {
    const md = itemMd(threadBoard(true))
    expect(md).toContain('Claude (C): Úr hallo@.\n  Önnur lína svarsins.\n')
    expect(md).not.toMatch(/^ +$/m)
  })

  it('a thread message loses control characters and keeps its lines', () => {
    const data = threadBoard()
    data.comments.push(msg('c7', { action_id: AID, user_id: 'u-c', body: 'Fyrst\u001b[31m\r\nAnnað', created_at: '2026-12-07T10:05:00Z' }))
    const md = itemMd(data)
    expect(md).not.toContain('\u001b')
    expect(md).toContain('Claude (C): Fyrst[31m\n  Annað\n')
  })

  it('saga.md carries the thread of a closed action', () => {
    const data = threadBoard()
    data.comments.push(msg('c5', { action_id: DID, body: 'Gert.', user_id: 'u-c', created_at: '2026-12-06T10:00:00Z' }))
    const saga = sagaOf(data).content
    expect(saga).toContain('Spjall í handtakinu:\n\n- 2026-12-06T10:00:00.000Z Claude (C): Gert.\n')
    expect(saga).not.toContain('Spurt:')
    const d = data.items[0]
    expect(() => renderSagaMd(d, data.plans, data.actions, data.rulings, participants)).not.toThrow()
    expect(renderSagaMd(d, data.plans, data.actions, data.rulings, participants)).not.toContain('Spjall í handtakinu')
    expect(renderSagaMd(d, data.plans, data.actions, data.rulings, participants, { comments: data.comments })).toContain('Gert.')
  })

  it('the closed line marks an unanswered question', () => {
    const data = threadBoard()
    data.comments.push(msg('c6', { action_id: DID, asks: true, body: 'Hvað með þetta?', created_at: '2026-12-07T12:30:00Z' }))
    expect(itemMd(data)).toContain(', óunnið, ósvöruð spurning í þræði: ')
    data.actions[1].handled_at = '2026-12-07T13:00:00Z'
    expect(itemMd(data)).not.toContain('ósvöruð spurning í þræði')
  })

  it('an action without a thread renders exactly as before', () => {
    const data = threadBoard()
    data.comments = []
    const md = itemMd(data)
    expect(md).not.toContain('Spjall í handtakinu')
    expect(md).not.toContain('Spurt: bíður')
    expect(md).not.toContain('ósvöruð spurning í þræði')
  })

  it('a picture of a message is one line under it', () => {
    const data = threadBoard()
    data.comments = [msg('c1', { action_id: AID, asks: true, body: 'Sjá mynd', created_at: '2026-12-07T10:01:00Z' })]
    data.files.push(pic('c1'))
    expect(itemMd(data)).toContain('(spurning) #c1: Sjá mynd\n  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa\n')
  })

  it('a message with only a picture ends at the colon', () => {
    const data = threadBoard()
    data.comments = [msg('c1', { action_id: AID, asks: true, body: '', created_at: '2026-12-07T10:01:00Z' })]
    data.files.push(pic('c1'))
    const lines = itemMd(data).split('\n')
    const i = lines.findIndex((l) => l.includes('(spurning) #c1:'))
    expect(lines[i].endsWith(':')).toBe(true)
    expect(lines[i + 1]).toBe('  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa')
  })

  it('an empty message without a picture says so', () => {
    const data = threadBoard()
    data.comments = [msg('c1', { action_id: AID, asks: true, body: '', created_at: '2026-12-07T10:01:00Z' })]
    const line = itemMd(data).split('\n').find((l) => l.includes('(spurning) #c1:'))
    expect(line.endsWith(': (tóm skilaboð, myndin vistaðist ekki)')).toBe(true)
  })

  it('two pictures of one message are two lines', () => {
    const data = threadBoard()
    data.comments = [msg('c1', { action_id: AID, asks: true, body: 'Tvær', created_at: '2026-12-07T10:01:00Z' })]
    data.files.push(
      pic('c1', { id: 'f2bbbbbb-0000-4000-8000-000000000002', name: 'image.jpg', created_at: '2026-12-08T14:40:00+00:00' }),
      pic('c1', { id: 'f1cccccc-0000-4000-8000-000000000003', name: 'image.jpg', created_at: '2026-12-08T14:35:00+00:00' }),
    )
    const lines = itemMd(data).split('\n').filter((l) => l.startsWith('  Mynd: image.jpg #'))
    expect(lines).toEqual(['  Mynd: image.jpg #f1cccccc', '  Mynd: image.jpg #f2bbbbbb'])
  })

  it('a picture name is made one line', () => {
    const data = threadBoard()
    data.comments = [msg('c1', { action_id: AID, asks: true, body: 'Nafn', created_at: '2026-12-07T10:01:00Z' })]
    data.files.push(pic('c1', { name: 'a\nb #x.png' }))
    const line = itemMd(data).split('\n').find((l) => l.startsWith('  Mynd:'))
    expect(line).toBe('  Mynd: a b #x.png #f1aaaaaa')
  })
})

describe('saga.md', () => {
  const sagaOf = (data) => mirrorTargets(data, NOW).find((t) => t.source === 'saga.md')

  it('is not written for an item with nothing closed', () => {
    const data = fullBoard()
    data.actions = data.actions.filter((a) => !a.done_at)
    expect(sagaOf(data)).toBeUndefined()
    expect(renderSagaMd(data.items[0], data.plans, data.actions, data.rulings, participants)).toBeNull()
  })

  it('moves a done plan and its rulings out of item.md and leaves one line', () => {
    const data = fullBoard()
    data.plans.find((p) => p.id === PLAN_ID).status = 'done'
    const md = renderFull(data).md
    expect(md).toContain('### Plan B\n\n- Auðkenni: b2000000\n- Staða: Á eftir\n')
    expect(md).not.toContain('### Plan A')
    expect(md).not.toContain('Engin ný tafla')
    expect(md).toContain('Lokin plön, úrskurðir þeirra eru í saga.md:\n\n- Plan A: Lokið, docs/plan-a.md, úrskurðir: 2\n')
    expect(sagaOf(data).content).toContain(
      '## Lokin plön\n\n### Plan A\n\n- Staða: Lokið\n- Slóð: docs/plan-a.md\n\nÚrskurðir:\n\n- R1 (kostnaður: Lítill): Engin ný tafla\n- R2 (snúið við): Seinni\n',
    )
  })

  it('leaves one line per closed action in item.md and never mirrors its payload', () => {
    const data = fullBoard()
    data.actions[0].payload = 'select 1;\r\nselect 2;'
    const md = renderFull(data).md
    expect(md).toContain('Lokin handtök, fullur texti er í saga.md:\n\n- #c2000000, lokið 2026-10-06 af Heimir (H): Keyra SQL\n')
    expect(md).not.toContain('select 1;')
    expect(md).not.toContain('### Handtak #c2000000')
    const saga = sagaOf(data).content
    expect(saga.startsWith('# Saga: Efnaskrá A og B: endurhönnun\n\n- Auðkenni: ' + ITEM_ID + '\n')).toBe(true)
    expect(saga).toContain('Það sem er opið er í item.md, og hún ræður ef skrárnar greinir á.')
    expect(saga).toContain(
      '### Handtak #c2000000, lokið\n\n- Eigandi: Heimir (H)\n- Stofnað: 2026-10-03T00:00:00.000Z\n- Lokið: 2026-10-06T00:00:00.000Z, af Heimir (H)\n\nKeyra SQL\n\nKóði: 19 stafir, ekki speglaður. Hann er í Huginn (huginn pull --json, actions, payload).\n',
    )
    expect(saga).not.toContain('select 1;')
    expect(saga).not.toContain('## Lokin plön')
    expect(saga.endsWith('\n')).toBe(true)
    expect(saga).not.toMatch(/\r/)
  })

  it('cuts by code points so an emoji is never split', () => {
    const data = fullBoard()
    data.actions[0].title = 'x'.repeat(139) + '😀' + 'yyyy'
    const line = renderFull(data).md.split('\n').find((l) => l.startsWith('- #c2000000'))
    expect(line.endsWith('x'.repeat(139) + '😀...')).toBe(true)
    expect(line).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/)
  })

  it('ends the line after the person when a closed action has no body', () => {
    const data = fullBoard()
    data.actions[0].body = null
    const line = renderFull(data).md.split('\n').find((l) => l.startsWith('- #c2000000'))
    expect(line).toBe('- #c2000000, lokið 2026-10-06 af Heimir (H)')
  })

  it('cuts a long closed action title to 140 characters on one line', () => {
    const data = fullBoard()
    data.actions[0].title = 'Lína eitt\n' + 'x'.repeat(200)
    const line = renderFull(data).md.split('\n').find((l) => l.startsWith('- #c2000000'))
    expect(line).toBe('- #c2000000, lokið 2026-10-06 af Heimir (H): Lína eitt ' + 'x'.repeat(130) + '...')
  })

  it('shows a cancelled action as one line in item.md and with who and why in saga.md', () => {
    const data = fullBoard()
    data.actions.push(
      { id: 'c3000000-gone', item_id: ITEM_ID, body: 'Hætt við', owner: 'u-h', payload: null, done_at: '2026-10-09T00:00:00Z', done_by: 'u-c', cancelled: true, cancel_reason: 'planið\nbreyttist', created_at: '2026-10-05T00:00:00Z' },
      { id: 'c4000000-nore', item_id: ITEM_ID, body: 'Án ástæðu', owner: 'u-h', payload: null, done_at: '2026-10-09T00:00:00Z', done_by: 'u-c', cancelled: true, cancel_reason: null, created_at: '2026-10-05T01:00:00Z' },
    )
    data.actions[1].updated_at = '2026-10-08T00:00:00Z'
    data.actions[1].updated_by = 'u-c'
    const md = renderFull(data).md
    expect(md).toContain('- #c3000000, fellt niður 2026-10-09 af Claude (C): Hætt við\n')
    expect(md).toContain('### Handtak #c1000000, opið\n\n- Eigandi: Heimir (H)\n- Stofnað: 2026-10-04T00:00:00.000Z\n- Breytt: 2026-10-08T00:00:00.000Z, af Claude (C)\n')
    const saga = sagaOf(data).content
    expect(saga).toContain('### Handtak #c3000000, fellt niður')
    expect(saga).toContain('- Fellt niður: 2026-10-09T00:00:00.000Z, af Claude (C), ástæða: planið breyttist')
    expect(saga).not.toContain('- Lokið: 2026-10-09')
    expect(saga).toContain('### Handtak #c4000000, fellt niður')
    expect(saga).toContain('- Fellt niður: 2026-10-09T00:00:00.000Z, af Claude (C)\n')
    expect(saga).toContain('- Lokið: 2026-10-06T00:00:00.000Z, af Heimir (H)')
  })

  it('the thread of a closed action keeps its pictures', () => {
    const data = fullBoard()
    data.actions = [{ id: 'e2000000-done', item_id: ITEM_ID, body: 'Lokið handtak', owner: 'u-h', payload: null, done_at: '2026-12-07T12:00:00Z', done_by: 'u-h', handled_at: null, created_at: '2026-12-06T09:00:00Z' }]
    data.comments = [{ id: 'c1', item_id: ITEM_ID, module_id: null, action_id: 'e2000000-done', body: 'Sjá mynd', user_id: 'u-h', created_at: '2026-12-07T10:01:00Z', project_id: 'pr', asks: false, reply_to: null }]
    data.files.push(pic('c1'))
    expect(sagaOf(data).content).toContain('Heimir (H): Sjá mynd\n  Mynd: skjaskot-2026-12-08-1432.png #f1aaaaaa\n')
  })

  it('gives the same saga.md for shuffled input rows', () => {
    const make = () => {
      const data = fullBoard()
      data.plans.find((p) => p.id === PLAN_ID).status = 'done'
      return data
    }
    const shuffled = make()
    for (const key of ['plans', 'rulings', 'actions']) shuffled[key].reverse()
    expect(sagaOf(shuffled).content).toBe(sagaOf(make()).content)
  })

  it('gives an uploaded file named saga.md the id suffix', () => {
    const data = board([item('i1')], { files: [file('aaaaaa-1', 'i1', 'saga.md', 10)] })
    expect(planMirror(data, new Map(), { now: NOW }).map((e) => e.path)).toEqual(['verk-i1-i1/item.md', 'verk-i1-i1/saga-aaaaaa.md', 'STATUS.md'])
  })

  it('renders saga.md one last time for an item that left the mirror set but has a folder', () => {
    const data = board([item('i1', { status: 'dropped', closed_at: '2026-10-30T00:00:00Z' })], {
      actions: [{ id: 'c9000000-x', item_id: 'i1', body: 'Gert', owner: 'u-h', payload: null, done_at: '2026-10-06T00:00:00Z', done_by: 'u-h', created_at: '2026-10-03T00:00:00Z' }],
    })
    expect(planMirror(data, new Map(), { now: NOW, folders: ['verk-i1-i1'] }).map((e) => e.path)).toEqual(['verk-i1-i1/item.md', 'verk-i1-i1/saga.md', 'STATUS.md'])
  })
})

describe('kinds, answers and snooze in the mirror', () => {
  const sagaOf = (data) => mirrorTargets(data, NOW).find((t) => t.source === 'saga.md').content
  const DONE = '2026-10-31T09:00:00Z'
  function action(id, extra = {}) {
    return {
      id,
      item_id: ITEM_ID,
      body: 'Texti handtaksins',
      title: null,
      advice: null,
      kind: 'check',
      answer: null,
      answer_text: null,
      owner: 'u-h',
      payload: null,
      done_at: null,
      done_by: null,
      cancelled: false,
      cancel_reason: null,
      handled_at: null,
      snoozed_until: null,
      snooze_reason: null,
      created_at: '2026-10-10T00:00:00Z',
      ...extra,
    }
  }
  function closedLine(data, id) {
    return renderFull(data).md.split('\n').find((l) => l.startsWith(`- #${id}`))
  }

  it('gives an open action its kind, title, snooze and advice', () => {
    const data = fullBoard()
    data.actions = [
      action('a1', {
        kind: 'yesno',
        title: 'Má þetta standa?',
        body: 'Útgáfa B er tilbúin.',
        advice: 'Já, B er betri.',
        snoozed_until: '2026-12-14',
        snooze_reason: 'Bíður\nRV',
      }),
    ]
    expect(renderFull(data).md).toContain(
      '### Handtak #a1, opið\n\n- Eigandi: Heimir (H)\n- Gerð: Já eða nei\n- Fyrirsögn: Má þetta standa?\n- Frestað til: 2026-12-14, Bíður RV\n- Stofnað: 2026-10-10T00:00:00.000Z\n\nÚtgáfa B er tilbúin.\n\nRáðlegging: Já, B er betri.\n',
    )
  })

  it('gives a check action no kind line, a legacy action no title line, and a snooze without reason no comma', () => {
    const data = fullBoard()
    data.actions = [action('a1', { snoozed_until: '2026-12-14' })]
    expect(renderFull(data).md).toContain(
      '### Handtak #a1, opið\n\n- Eigandi: Heimir (H)\n- Frestað til: 2026-12-14\n- Stofnað: 2026-10-10T00:00:00.000Z\n\nTexti handtaksins\n\n## Spurningar',
    )
  })

  it('writes the answer on a closed line and marks one a person closed and no session handled', () => {
    const data = fullBoard()
    data.actions = [
      action('a2', { kind: 'yesno', title: 'Má þetta standa?', answer: 'no', answer_text: 'af því', done_at: DONE, done_by: 'u-a', handled_at: '2026-10-31T10:00:00Z' }),
      action('a3', { kind: 'yesno', title: 'Má þetta standa?', answer: 'no', answer_text: 'af\nþví', done_at: DONE, done_by: 'u-a' }),
      action('a4', { kind: 'text', title: 'Hvaða litur?', answer_text: 'Blár', done_at: DONE, done_by: 'u-h', handled_at: DONE }),
      action('a5', { title: 'Keyra SQL', done_at: DONE, done_by: 'u-h' }),
      action('a6', { title: 'Keyra SQL', done_at: DONE, done_by: 'u-c', handled_at: DONE }),
      action('a7', { kind: 'yesno', title: 'Hætt við', done_at: DONE, done_by: 'u-c', cancelled: true }),
    ]
    expect(closedLine(data, 'a2')).toBe('- #a2, lokið 2026-10-31 af Árni (Á), svar: Nei, af því: Má þetta standa?')
    expect(closedLine(data, 'a3')).toBe('- #a3, lokið 2026-10-31 af Árni (Á), svar: Nei, af því, óunnið: Má þetta standa?')
    expect(closedLine(data, 'a4')).toBe('- #a4, lokið 2026-10-31 af Heimir (H), svar: Blár: Hvaða litur?')
    expect(closedLine(data, 'a5')).toBe('- #a5, lokið 2026-10-31 af Heimir (H), óunnið: Keyra SQL')
    expect(closedLine(data, 'a6')).toBe('- #a6, lokið 2026-10-31 af Claude (C): Keyra SQL')
    expect(closedLine(data, 'a7')).toBe('- #a7, fellt niður 2026-10-31 af Claude (C): Hætt við')
  })

  it('clips the closed line to the title of a legacy action, not its whole body', () => {
    const data = fullBoard()
    data.actions = [action('a8', { body: 'Samþykkja útgáfu\n\nLengri texti sem á ekki heima í línunni.', done_at: DONE, done_by: 'u-h', handled_at: DONE })]
    expect(closedLine(data, 'a8')).toBe('- #a8, lokið 2026-10-31 af Heimir (H): Samþykkja útgáfu')
  })

  it('keeps the answer of yesno and text actions in saga.md, after the done line', () => {
    const data = fullBoard()
    data.actions = [
      action('a2', { kind: 'yesno', title: 'Má þetta standa?', answer: 'yes', done_at: DONE, done_by: 'u-a' }),
      action('a4', { kind: 'text', title: 'Hvaða litur?', answer_text: 'Blár', done_at: DONE, done_by: 'u-h' }),
      action('a5', { title: 'Keyra SQL', done_at: DONE, done_by: 'u-h' }),
    ]
    const saga = sagaOf(data)
    expect(saga).toContain('- Lokið: 2026-10-31T09:00:00.000Z, af Árni (Á)\n- Svar: Já\n')
    expect(saga).toContain('- Lokið: 2026-10-31T09:00:00.000Z, af Heimir (H)\n- Svar: Blár\n')
    const check = saga.slice(saga.indexOf('### Handtak #a5'))
    expect(check).toContain('- Lokið: 2026-10-31T09:00:00.000Z, af Heimir (H)\n\n')
    expect(check).not.toContain('- Svar:')
  })

  it('shows the snooze of the item after Bíður eftir, or after Staða when it waits on nobody', () => {
    const data = fullBoard()
    data.items[0].snoozed_until = '2026-12-14'
    data.items[0].snooze_reason = 'Bíður RV'
    expect(renderFull(data).md).toContain('- Bíður eftir: Heimir (H)\n- Frestað til: 2026-12-14, Bíður RV\n- Módúll:')
    const alone = board([item('i1', { snoozed_until: '2026-12-14', snooze_reason: null })])
    const md = mirrorTargets(alone, NOW).find((t) => t.source === 'item.md').content
    expect(md).toContain('- Staða: Nýtt\n- Frestað til: 2026-12-14\n- Stofnað:')
    expect(renderFull(fullBoard()).md).not.toContain('Frestað til')
  })

  it('prints Frestað til only while the snooze runs: not for a past day or today, yes for a later day', () => {
    // NOW is 2026-10-31. Migration 0018 never clears snoozed_until when the day comes.
    for (const [until, shown] of [['2026-10-20', false], ['2026-10-31', false], ['2026-11-01', true]]) {
      const data = fullBoard()
      data.items[0].snoozed_until = until
      data.actions = [action('a1', { snoozed_until: until })]
      const md = renderFull(data).md
      expect(md.includes(`- Bíður eftir: Heimir (H)\n- Frestað til: ${until}\n- Módúll:`)).toBe(shown)
      expect(md.includes(`- Eigandi: Heimir (H)\n- Frestað til: ${until}\n- Stofnað:`)).toBe(shown)
      expect(md.split('Frestað til').length - 1).toBe(shown ? 2 : 0)
    }
  })

  it('item.md names the outside wait', () => {
    const data = fullBoard()
    Object.assign(data.items[0], { snoozed_until: '2026-12-21', snooze_reason: 'Tilboð sent 27. nóv.', waits_for: 'Karen hjá Brynju' })
    const md = renderFull(data).md
    expect(md).toContain('- Bíður utanaðkomandi: Karen hjá Brynju, gá aftur 2026-12-21, Tilboð sent 27. nóv.\n')
    expect(md).not.toContain('- Frestað til:')
    data.items[0].snooze_reason = null
    expect(renderFull(data).md).toContain('- Bíður utanaðkomandi: Karen hjá Brynju, gá aftur 2026-12-21\n')
  })

  it('a plain snooze still reads Frestað til', () => {
    const data = fullBoard()
    Object.assign(data.items[0], { snoozed_until: '2026-12-21', snooze_reason: null, waits_for: null })
    const md = renderFull(data).md
    expect(md).toContain('- Frestað til: 2026-12-21\n')
    expect(md).not.toContain('Bíður utanaðkomandi')
  })

  it('a wait whose day has come prints neither line', () => {
    const data = fullBoard()
    Object.assign(data.items[0], { snoozed_until: '2026-10-31', waits_for: 'Karen hjá Brynju' })
    const md = renderFull(data).md
    expect(md).not.toContain('Bíður utanaðkomandi')
    expect(md).not.toContain('- Frestað til:')
  })

  it('writes STATUS.md as pull --all does on the day of now', () => {
    const data = board([item('i1', { status: 'parked' }), item('i2', { snoozed_until: '2026-12-14' })])
    const status = mirrorTargets(data, NOW).find((t) => t.source === 'STATUS.md').content
    expect(status).toBe(statusMarkdown(data, participants, { today: '2026-10-31', all: true }))
    expect(status).toContain('## Í bið\n- ')
    expect(status).toContain('## Frestað\n- ')
  })
})

describe('boardWarnings', () => {
  const waiting = (id, extra = {}) => item(id, { status: 'waiting', waiting_on: 'u-h', created_by: 'u-c', ...extra })
  const open = (id, itemId, owner, extra = {}) => ({ id, item_id: itemId, body: 'x', owner, done_at: null, snoozed_until: null, created_at: '2026-10-02T00:00:00Z', ...extra })
  const question = (id, itemId, to, answer = null) => ({ id, item_id: itemId, body: '?', asked_by: 'u-c', asked_to: to, answer, created_at: '2026-10-02T00:00:00Z' })
  const NOBODY = 'Spjaldið "Verk i04" #i04 bíður Heimis án handtaks eða spurningar til hans. Skrifaðu handtak eða færðu spjaldið.'
  const PARKED = 'Spjaldið "Verk i05" #i05 er í bið en ber opið handtak eða ósvaraða spurningu.'

  it('warns about a card Claude left waiting on a person with nothing of theirs on it', () => {
    const data = board([waiting('i04')], {
      actions: [open('a1', 'i04', 'u-c'), open('a2', 'i04', 'u-h', { done_at: '2026-10-20T00:00:00Z' })],
      questions: [question('q1', 'i04', 'u-a'), question('q2', 'i04', 'u-h', 'Já')],
    })
    expect(boardWarnings(data, '2026-10-31')).toEqual([NOBODY])
  })

  it('names another participant by display name', () => {
    const P = { id: 'p-r', user_id: 'u-r', short: 'RV', display_name: 'Rúnar\nV', is_service: false, project_id: 'pr' }
    const data = board([waiting('i04', { waiting_on: 'u-r' })], { participants: [...participants, P] })
    expect(boardWarnings(data, '2026-10-31')).toEqual([
      'Spjaldið "Verk i04" #i04 bíður Rúnar V án handtaks eða spurningar til hans. Skrifaðu handtak eða færðu spjaldið.',
    ])
  })

  it('is quiet when the person has an open action or question, created the card, the card is snoozed or waits on Claude', () => {
    const today = '2026-10-31'
    expect(boardWarnings(board([waiting('i04')], { actions: [open('a1', 'i04', 'u-h')] }), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04')], { questions: [question('q1', 'i04', 'u-h')] }), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04', { created_by: 'u-h' })]), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04', { snoozed_until: '2026-11-02' })]), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04', { waiting_on: 'u-c' })]), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04', { waiting_on: null })]), today)).toEqual([])
    expect(boardWarnings(board([waiting('i04', { waiting_on: 'u-unknown' })]), today)).toEqual([])
    // A snooze that has run out does not hide the card.
    expect(boardWarnings(board([waiting('i04', { snoozed_until: '2026-10-31' })]), today)).toEqual([NOBODY])
  })

  it('warns about a parked card that carries an open action or an unanswered question', () => {
    const today = '2026-10-31'
    const parked = (id) => item(id, { status: 'parked' })
    expect(boardWarnings(board([parked('i05')], { actions: [open('a1', 'i05', 'u-h')] }), today)).toEqual([PARKED])
    expect(boardWarnings(board([parked('i05')], { questions: [question('q1', 'i05', 'u-h')] }), today)).toEqual([PARKED])
    expect(
      boardWarnings(
        board([parked('i05')], {
          actions: [open('a1', 'i05', 'u-h', { done_at: '2026-10-20T00:00:00Z' })],
          questions: [question('q1', 'i05', 'u-h', 'Nei')],
        }),
        today,
      ),
    ).toEqual([])
  })

  it('sorts by the creation of the card, then id', () => {
    const data = board(
      [
        item('i05', { status: 'parked', created_at: '2026-10-03T00:00:00Z' }),
        waiting('i04', { created_at: '2026-10-05T00:00:00Z' }),
        waiting('i03', { created_at: '2026-10-03T00:00:00Z' }),
      ],
      { actions: [open('a1', 'i05', 'u-h')] },
    )
    expect(boardWarnings(data, '2026-10-31').map((w) => w.match(/#(i\d+)/)[1])).toEqual(['i03', 'i05', 'i04'])
  })
  it('warns about an open plan without a prompt on a card that uses the order', () => {
    const today = '2026-10-31'
    const pl = (id, extra = {}) => ({ id, item_id: 'i05', name: `Plan ${id.toUpperCase()}: efni`, status: 'todo', position: 0, prompt: null, needs: [], hold: null, ...extra })
    const ready = item('i05', { status: 'ready' })
    const warn = 'Spjaldið "Verk i05" #i05: Plan B má byggja en ber ekkert prompt. Skrifaðu það með plan set --prompt-file, eða stöðvaðu planið með --hold.'
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([warn])
    // Not on a card that does not use the order, not for a waiting or stopped plan, not on a parked or closed card.
    expect(boardWarnings(board([ready], { plans: [pl('a'), pl('b', { position: 1 })] }), today)).toEqual([])
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1, needs: ['a'] })] }), today)).toEqual([])
    expect(boardWarnings(board([ready], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1, hold: 'Stopp' })] }), today)).toEqual([])
    const parked = item('i05', { status: 'parked' })
    expect(boardWarnings(board([parked], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([])
    const done = item('i05', { status: 'done', closed_at: '2026-10-30T10:00:00+00:00' })
    expect(boardWarnings(board([done], { plans: [pl('a', { prompt: 'Lotuheiti: a' }), pl('b', { position: 1 })] }), today)).toEqual([])
  })
})

describe('pointerJson', () => {
  it('has the fixed keys in a fixed order and ends with a newline', () => {
    const f = file('f2', 'i1', 'upptaka.mp4', 12 * MB, { mime: 'video/mp4' })
    const text = pointerJson(f, 'ab'.repeat(32))
    expect(text.endsWith('}\n')).toBe(true)
    expect(Object.keys(JSON.parse(text))).toEqual(['name', 'size', 'mime', 'storage_path', 'sha256'])
    expect(pointerJson(f, 'ab'.repeat(32))).toBe(text)
  })
})

describe('sync on disk', () => {
  let out
  const BYTES = {
    [sp(ITEM_ID, 'f1000000-0001', 'drog.md')]: Buffer.from('x'.repeat(120)),
    [sp(ITEM_ID, 'f2000000-0002', 'upptaka.mp4')]: Buffer.from('big video'),
  }
  let downloads
  const download = async (path) => {
    downloads.push(path)
    if (!BYTES[path]) throw new Error(`no ${path}`)
    return BYTES[path]
  }

  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), 'huginn-sync-'))
    downloads = []
  })
  afterEach(() => {
    rmSync(out, { recursive: true, force: true })
  })

  async function run(data, fetch = download) {
    const folders = listFolders(out)
    const targets = mirrorTargets(data, NOW, folders)
    const existing = readExisting(out, targets)
    const plan = planMirror(data, existing, { now: NOW, folders })
    return executeMirror(out, plan, { download: fetch })
  }

  it('writes everything once, then a second run writes and downloads nothing', async () => {
    const data = fullBoard()
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    const first = await run(data)
    expect(first.written).toEqual([`${slug}/item.md`, `${slug}/saga.md`, `${slug}/drog.md`, 'STATUS.md'])
    expect(first.pointers).toEqual([`${slug}/upptaka.mp4.pointer.json`])
    expect(first.skipped).toEqual([])
    expect(downloads.length).toBe(2)

    const pointer = JSON.parse(readFileSync(join(out, slug, 'upptaka.mp4.pointer.json'), 'utf8'))
    expect(pointer).toEqual({
      name: 'upptaka.mp4',
      size: 12 * MB,
      mime: 'video/mp4',
      storage_path: sp(ITEM_ID, 'f2000000-0002', 'upptaka.mp4'),
      sha256: sha(Buffer.from('big video')),
    })
    expect(readFileSync(join(out, 'STATUS.md'), 'utf8')).toContain('# Staða: Metta')
    expect(readdirSync(join(out, slug)).sort()).toEqual(['drog.md', 'item.md', 'saga.md', 'upptaka.mp4.pointer.json'])

    downloads = []
    const second = await run(data)
    expect(second.written).toEqual([])
    expect(second.pointers).toEqual([])
    expect(second.skipped.length).toBe(5)
    expect(downloads).toEqual([])
  })

  it('dry run writes nothing and downloads nothing', async () => {
    const data = fullBoard()
    const targets = mirrorTargets(data, NOW)
    const plan = planMirror(data, readExisting(out, targets), { now: NOW })
    const result = await executeMirror(out, plan, { download, dryRun: true })
    expect(result.written.length).toBe(4)
    expect(result.pointers.length).toBe(1)
    expect(readdirSync(out)).toEqual([])
    expect(downloads).toEqual([])
  })

  it('never deletes local files and leaves no temp files', async () => {
    mkdirSync(join(out, 'gamalt-verk-123456'), { recursive: true })
    writeFileSync(join(out, 'gamalt-verk-123456', 'item.md'), 'gamalt\n')
    await run(fullBoard())
    expect(existsSync(join(out, 'gamalt-verk-123456', 'item.md'))).toBe(true)
    const all = readdirSync(out, { recursive: true })
    expect(all.some((p) => String(p).includes('huginn-tmp'))).toBe(false)
  })

  it('rewrites a changed item.md with LF endings and a final newline', async () => {
    const data = fullBoard()
    await run(data)
    data.items[0].summary = 'Ný staða'
    const again = await run(data)
    // The summary is not part of STATUS.md, so only item.md changes.
    expect(again.written).toEqual(['efnaskra-a-og-b-endurhonnun-a1b2c3/item.md'])
    const text = readFileSync(join(out, 'efnaskra-a-og-b-endurhonnun-a1b2c3', 'item.md'), 'utf8')
    expect(text).toContain('Ný staða')
    expect(text.endsWith('\n')).toBe(true)
    expect(text.includes('\r')).toBe(false)
  })

  it('keeps going when one download fails, writes later files and STATUS.md, and reports exit code 1', async () => {
    const data = fullBoard()
    data.files.push(file('f4000000-0004', ITEM_ID, 'seinni.txt', 5, { created_at: '2026-10-09T00:00:00Z' }))
    const later = sp(ITEM_ID, 'f4000000-0004', 'seinni.txt')
    const flaky = async (path) => {
      downloads.push(path)
      if (path.endsWith('_drog.md')) throw new Error('HTTP 500')
      if (path === later) return Buffer.from('hallo')
      return download(path)
    }
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    const result = await run(data, flaky)
    expect(result.failed).toEqual([{ path: slug + '/drog.md', reason: 'HTTP 500' }])
    expect(result.written).toEqual([slug + '/item.md', slug + '/saga.md', slug + '/seinni.txt', 'STATUS.md'])
    expect(result.pointers).toEqual([slug + '/upptaka.mp4.pointer.json'])
    expect(existsSync(join(out, 'STATUS.md'))).toBe(true)
    expect(existsSync(join(out, slug, 'drog.md'))).toBe(false)
    const report = syncReport(out, result, false)
    expect(report.exitCode).toBe(1)
    expect(report.json.ok).toBe(false)
    expect(report.json.failed).toEqual(result.failed)
    expect(report.text).toContain('Mistókst: 1\n  ' + slug + '/drog.md: HTTP 500')
    expect(syncReport(out, await run(data), false).exitCode).toBe(0)
  })

  it('lists a storage_path outside the item as failed and never downloads it', async () => {
    const data = fullBoard()
    data.files[0].storage_path = 'other-project/x/f1_drog.md'
    const result = await run(data)
    expect(result.failed).toEqual([{ path: 'efnaskra-a-og-b-endurhonnun-a1b2c3/drog.md', reason: BAD_STORAGE_PATH }])
    expect(downloads).not.toContain('other-project/x/f1_drog.md')
    expect(result.written).toContain('STATUS.md')
  })

  it('writes into the old folder after a title change and makes no new one', async () => {
    const data = fullBoard()
    await run(data)
    data.items[0].title = 'Alveg nýr titill'
    downloads = []
    const again = await run(data)
    expect(again.written).toEqual(['efnaskra-a-og-b-endurhonnun-a1b2c3/item.md', 'efnaskra-a-og-b-endurhonnun-a1b2c3/saga.md', 'STATUS.md'])
    expect(readdirSync(out).sort()).toEqual(['STATUS.md', 'efnaskra-a-og-b-endurhonnun-a1b2c3'])
    expect(readFileSync(join(out, 'efnaskra-a-og-b-endurhonnun-a1b2c3', 'item.md'), 'utf8')).toContain('# Alveg nýr titill')
    expect(downloads).toEqual([])
  })

  it('rewrites item.md of a dropped item that has a folder, without downloads, and leaves its files', async () => {
    const data = fullBoard()
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    await run(data)
    data.items[0].status = 'dropped'
    data.items[0].closed_at = '2026-10-31T11:00:00Z'
    downloads = []
    const again = await run(data)
    expect(again.written).toEqual([slug + '/item.md', 'STATUS.md'])
    expect(downloads).toEqual([])
    expect(readFileSync(join(out, slug, 'item.md'), 'utf8')).toContain('- Staða: Hætt við')
    expect(readdirSync(join(out, slug)).sort()).toEqual(['drog.md', 'item.md', 'saga.md', 'upptaka.mp4.pointer.json'])
  })

  it('gives a dropped item without a folder nothing', async () => {
    const data = fullBoard()
    data.items[0].status = 'dropped'
    data.items[0].closed_at = '2026-10-31T11:00:00Z'
    const result = await run(data)
    expect(result.written).toEqual(['STATUS.md'])
    expect(readdirSync(out)).toEqual(['STATUS.md'])
  })

  it('writes a pointer with a warning when the downloaded bytes are 10 MB or more, then skips it', async () => {
    const data = fullBoard()
    const slug = 'efnaskra-a-og-b-endurhonnun-a1b2c3'
    const big = Buffer.alloc(MIRROR_MAX_BYTES, 1)
    const liar = async (path) => {
      downloads.push(path)
      return path.endsWith('_drog.md') ? big : download(path)
    }
    const result = await run(data, liar)
    expect(result.written).toEqual([slug + '/item.md', slug + '/saga.md', 'STATUS.md'])
    expect(result.pointers).toEqual([slug + '/drog.md.pointer.json', slug + '/upptaka.mp4.pointer.json'])
    expect(result.warnings).toEqual([
      slug + '/drog.md: skráin er ' + MIRROR_MAX_BYTES + ' bæti í Storage en 120 bæti samkvæmt gagnagrunni, bendiskrá skrifuð í staðinn.',
    ])
    expect(existsSync(join(out, slug, 'drog.md'))).toBe(false)
    const pointer = JSON.parse(readFileSync(join(out, slug, 'drog.md.pointer.json'), 'utf8'))
    expect(pointer.size).toBe(MIRROR_MAX_BYTES)
    expect(pointer.sha256).toBe(sha(big))
    expect(syncReport(out, result, false).text).toContain('Viðvaranir: 1')
    downloads = []
    const again = await run(data, liar)
    expect(again.written).toEqual([])
    expect(again.pointers).toEqual([])
    expect(downloads).toEqual([])
  })

  it('refuses a path that leaves the out folder', () => {
    expect(() => resolveInside(out, '../x')).toThrow()
    expect(() => resolveInside(out, 'a/../../x')).toThrow()
    expect(() => resolveInside(out, join(tmpdir(), 'x'))).toThrow()
    expect(resolveInside(out, 'a/b.md')).toBe(join(out, 'a', 'b.md'))
  })
})
