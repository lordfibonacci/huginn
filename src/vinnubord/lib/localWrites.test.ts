import { describe, it, expect } from 'vitest'
import { applyRows, applyWrites, keepWrites, rowsOfProject, type LocalRow, type WriteBoard } from './localWrites'
import { mineNow, type MineBoard } from './mine'
import { picturesByComment } from './files'
import type { Action, Comment, FileRow, Item, Participant, Question } from './types'

const HEIMIR = 'u-heimir'
const SERVICE = 'u-service'

function item(over: Partial<Item> = {}): Item {
  return {
    id: 'i1', created_at: '2026-12-01', project_id: 'p1', module_id: null, title: 'T', summary: null, body: null,
    status: 'new', waiting_on: null, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null, next_step: null,
    next_prompt: null, created_by: HEIMIR, updated_by: null, updated_at: '2026-01-01T00:00:00Z', closed_at: null,
    snoozed_until: null, snooze_reason: null, waits_for: null, ...over,
  }
}

function action(over: Partial<Action> = {}): Action {
  return {
    id: 'a1', created_at: '2026-12-02', project_id: 'p1', item_id: 'i1', body: 'x', owner: HEIMIR, created_by: null, payload: null,
    done_at: null, done_by: null, updated_at: null, updated_by: null, cancelled: false, cancel_reason: null,
    title: null, advice: null, kind: 'check', answer: null, answer_text: null, snoozed_until: null, snooze_reason: null,
    handled_at: null, handled_by: null, reopened_at: null, ...over,
  }
}

function comment(over: Partial<Comment> = {}): Comment {
  return {
    id: 'c1', created_at: '2026-12-03T10:00:00+00:00', project_id: 'p1', item_id: 'i1', module_id: null, body: 'b',
    user_id: HEIMIR, action_id: null, asks: false, reply_to: null, ...over,
  }
}

function question(over: Partial<Question> = {}): Question {
  return {
    id: 'q1', created_at: '2026-12-03', project_id: 'p1', item_id: 'i1', body: 'Q?', asked_by: HEIMIR, asked_to: SERVICE,
    answer: null, answered_by: null, answered_at: null, ...over,
  }
}

function picture(over: Partial<FileRow> = {}): FileRow {
  return {
    id: 'f1', created_at: '2026-12-03T10:00:00+00:00', project_id: 'p1', item_id: 'i1', name: 'mynd.png',
    storage_path: 'p1/i1/u_mynd.png', size: 10, mime: 'image/png', repo_path: null, note: null, comment_id: null,
    uploaded_by: HEIMIR, updated_at: null, updated_by: null, ...over,
  }
}

function makeBoard(): WriteBoard {
  return {
    items: [item()],
    actions: [action(), action({ id: 'a2' })],
    comments: [comment()],
    questions: [question()],
    files: [],
  }
}

describe('applyRows', () => {
  it('a row already in the list is replaced', () => {
    const board = makeBoard()
    const row = action({ done_at: '2026-12-08T09:00:00Z', done_by: HEIMIR })
    const result = applyRows(board, [{ list: 'actions', row }])
    expect(result.actions).toHaveLength(2)
    expect(result.actions[0]).toBe(row)
    expect(result.actions[1]).toBe(board.actions[1])
    expect(result.items).toBe(board.items)
  })
  it('a new row is added at the end', () => {
    const board = makeBoard()
    const row = comment({ id: 'c-new' })
    const result = applyRows(board, [{ list: 'comments', row }])
    expect(result.comments).toHaveLength(2)
    expect(result.comments[1]).toBe(row)
  })
  it('a message and its picture are laid in together', () => {
    const board = makeBoard()
    const c9 = comment({ id: 'c9' })
    const p9 = picture({ id: 'p9', comment_id: 'c9' })
    const result = applyRows(board, [
      { list: 'comments', row: c9 },
      { list: 'files', row: p9 },
    ])
    expect(result.comments).toHaveLength(board.comments.length + 1)
    expect(result.files).toEqual([p9])
    expect(picturesByComment(result.files).get('c9')).toEqual([p9])
    expect(result.items).toBe(board.items)
  })
  it('no rows returns the board itself', () => {
    const board = makeBoard()
    expect(applyRows(board, [])).toBe(board)
  })
  it('an answered action and its moved card leave no line for the owner', () => {
    const participants = [
      { user_id: SERVICE, is_service: true },
      { user_id: HEIMIR, is_service: false },
    ] as Participant[]
    const board: MineBoard & WriteBoard = {
      items: [item({ status: 'waiting', waiting_on: HEIMIR })],
      actions: [action()],
      comments: [],
      questions: [],
      files: [],
      participants,
    }
    const closed = action({ done_at: '2026-12-08T09:00:00Z', done_by: HEIMIR })
    const moved = item({ status: 'waiting', waiting_on: SERVICE })
    const actionOnly = applyRows(board, [{ list: 'actions', row: closed }])
    const lines = mineNow(actionOnly, HEIMIR, '2026-12-08')
    expect(lines).toHaveLength(1)
    expect(lines[0].kind).toBe('item')
    const both = applyRows(board, [
      { list: 'actions', row: closed },
      { list: 'items', row: moved },
    ])
    expect(mineNow(both, HEIMIR, '2026-12-08')).toEqual([])
  })
})

describe('keepWrites and applyWrites', () => {
  const written = action({ snoozed_until: '2026-12-20' })
  const rows: LocalRow[] = [{ list: 'actions', row: written }]

  it('a write made after the load began is laid over it', () => {
    const kept = keepWrites([{ rows, at: 1000 }], 900)
    expect(kept).toHaveLength(1)
    const loaded = makeBoard()
    const result = applyWrites(loaded, kept)
    expect(result.actions[0]).toBe(written)
  })
  it('a write the load began after is dropped', () => {
    expect(keepWrites([{ rows, at: 1000 }], 1001)).toEqual([])
    expect(keepWrites([{ rows, at: 1000 }], 1000)).toHaveLength(1)
  })
  it('two writes of one row end with the later', () => {
    const snoozed = action({ snoozed_until: '2026-12-20' })
    const woken = action({ snoozed_until: null })
    const result = applyWrites(makeBoard(), [
      { rows: [{ list: 'actions', row: snoozed }], at: 1000 },
      { rows: [{ list: 'actions', row: woken }], at: 1100 },
    ])
    expect(result.actions[0]).toBe(woken)
    expect(result.actions).toHaveLength(2)
  })
})

describe('rowsOfProject', () => {
  it('rows of another project are left out', () => {
    const first: LocalRow = { list: 'actions', row: action({ project_id: 'p1' }) }
    const second: LocalRow = { list: 'comments', row: comment({ project_id: 'p2' }) }
    expect(rowsOfProject([first, second], 'p1')).toEqual([first])
  })
})
