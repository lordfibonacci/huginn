// One rule for the Skjöl tab, the file sort and the fresh mark:
// a replaced file is stamped by its last replace, a new one by its upload.
// A row with comment_id is a picture in a chat message: documentFiles is what every list and count of files reads.
import type { FileRow } from './types'

export type FileStamp = { at: string | null; by: string; updated: boolean }

export function fileStamp(file: Pick<FileRow, 'created_at' | 'uploaded_by' | 'updated_at' | 'updated_by'>): FileStamp {
  if (file.updated_at) return { at: file.updated_at, by: file.updated_by ?? file.uploaded_by, updated: true }
  return { at: file.created_at, by: file.uploaded_by, updated: false }
}

function timeOf(at: string | null): number {
  if (!at) return Number.NEGATIVE_INFINITY
  const t = Date.parse(at)
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t
}

export function sortFiles(files: FileRow[]): FileRow[] {
  return [...files].sort((a, b) => {
    const ta = timeOf(fileStamp(a).at)
    const tb = timeOf(fileStamp(b).at)
    if (ta !== tb) return ta < tb ? -1 : 1
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

// A file row with comment_id is a picture in a chat message, never a document (0022).
// A row without the key (a literal in a test, a row read before the column) is a document.
export function isPicture(file: { comment_id?: string | null }): boolean {
  return typeof file.comment_id === 'string' && file.comment_id !== ''
}

// The rows that are documents, in the order given.
export function documentFiles<F extends { comment_id?: string | null }>(files: F[]): F[] {
  return files.filter((f) => !isPicture(f))
}

// The pictures of each message by comment id, each list in the order of sortFiles.
// Documents are left out, and a message without a picture has no entry.
export function picturesByComment(files: FileRow[]): Map<string, FileRow[]> {
  const map = new Map<string, FileRow[]>()
  for (const f of sortFiles(files)) {
    if (!isPicture(f) || f.comment_id === null) continue
    const list = map.get(f.comment_id)
    if (list) list.push(f)
    else map.set(f.comment_id, [f])
  }
  return map
}
