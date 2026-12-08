// Rows this browser wrote, laid into the board it holds until a load that began after the write brings them itself.
import type { Action, BoardData, Comment, FileRow, Item, Question } from './types'

export type LocalRow =
  | { list: 'items'; row: Item }
  | { list: 'actions'; row: Action }
  | { list: 'comments'; row: Comment }
  | { list: 'questions'; row: Question }
  | { list: 'files'; row: FileRow }

// Rows of one write, and when its answer came (epoch ms).
export type LocalWrite = { rows: LocalRow[]; at: number }
export type WriteBoard = Pick<BoardData, 'items' | 'actions' | 'comments' | 'questions' | 'files'>

function lay<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((r) => r.id === row.id)
  if (i === -1) return [...list, row]
  const next = list.slice()
  next[i] = row
  return next
}

// Each row replaces the row with its id in its list, or is added at the end.
// The board object is returned as it is when rows is empty; untouched lists keep their identity.
export function applyRows<B extends WriteBoard>(board: B, rows: LocalRow[]): B {
  if (rows.length === 0) return board
  let items = board.items
  let actions = board.actions
  let comments = board.comments
  let questions = board.questions
  let files = board.files
  for (const r of rows) {
    if (r.list === 'items') items = lay(items, r.row)
    else if (r.list === 'actions') actions = lay(actions, r.row)
    else if (r.list === 'comments') comments = lay(comments, r.row)
    else if (r.list === 'questions') questions = lay(questions, r.row)
    else if (r.list === 'files') files = lay(files, r.row)
  }
  return { ...board, items, actions, comments, questions, files }
}

// The writes a finished load cannot be trusted to hold: those answered at or after the load began.
export function keepWrites(writes: LocalWrite[], loadBeganAt: number): LocalWrite[] {
  return writes.filter((w) => w.at >= loadBeganAt)
}

// applyRows for every write, oldest first.
export function applyWrites<B extends WriteBoard>(board: B, writes: LocalWrite[]): B {
  return [...writes].sort((a, b) => a.at - b.at).reduce((b, w) => applyRows(b, w.rows), board)
}

export function rowsOfProject(rows: LocalRow[], projectId: string): LocalRow[] {
  return rows.filter((r) => r.row.project_id === projectId)
}
