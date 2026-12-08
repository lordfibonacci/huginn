import { describe, expect, it } from 'vitest'
import { documentFiles, fileStamp, isPicture, picturesByComment, sortFiles } from './files'
import type { FileRow } from './types'

const row = (p: Partial<FileRow>): FileRow => ({
  id: 'f', created_at: '2026-11-03T06:07:00Z', project_id: 'p', item_id: 'i', name: 'a.md', storage_path: 'p/i/x_a.md',
  size: 1, mime: null, repo_path: null, note: null, comment_id: null, uploaded_by: 'arni', updated_at: null, updated_by: null, ...p,
})

describe('fileStamp', () => {
  it('a never replaced file is stamped by its upload', () => {
    expect(fileStamp(row({}))).toEqual({ at: '2026-11-03T06:07:00Z', by: 'arni', updated: false })
  })
  it('a replaced file is stamped by its last replace, by the replacer', () => {
    expect(fileStamp(row({ updated_at: '2026-11-03T07:55:00Z', updated_by: 'claude' }))).toEqual({
      at: '2026-11-03T07:55:00Z', by: 'claude', updated: true,
    })
  })
  it('updated_at without updated_by keeps the uploader as author', () => {
    expect(fileStamp(row({ updated_at: '2026-11-03T07:55:00Z' })).by).toBe('arni')
  })
})

describe('sortFiles', () => {
  it('orders by the stamp, so a replaced file moves to where a new one would', () => {
    const a = row({ id: 'a', created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-03T09:00:00Z', updated_by: 'claude' })
    const b = row({ id: 'b', created_at: '2026-11-02T10:00:00Z' })
    const c = row({ id: 'c', created_at: null })
    expect(sortFiles([a, b, c]).map((f) => f.id)).toEqual(['c', 'b', 'a'])
  })
  it('an unparsable time sorts first like a null time', () => {
    const a = row({ id: 'a', created_at: 'not a date' })
    const b = row({ id: 'b', created_at: '2026-11-02T10:00:00Z' })
    expect(sortFiles([b, a]).map((f) => f.id)).toEqual(['a', 'b'])
  })
  it('the same stamp time sorts by id', () => {
    const b = row({ id: 'b', created_at: '2026-11-02T10:00:00Z' })
    const a = row({ id: 'a', created_at: '2026-11-02T10:00:00Z' })
    expect(sortFiles([b, a]).map((f) => f.id)).toEqual(['a', 'b'])
  })
  it('does not change the input', () => {
    const list = [row({ id: 'b', created_at: '2026-11-02T10:00:00Z' }), row({ id: 'a', created_at: '2026-11-01T10:00:00Z' })]
    sortFiles(list)
    expect(list.map((f) => f.id)).toEqual(['b', 'a'])
  })
})

describe('isPicture', () => {
  it('a row with comment_id is a picture, one without is a document', () => {
    expect(isPicture(row({ comment_id: 'c1' }))).toBe(true)
    expect(isPicture(row({}))).toBe(false)
    expect(isPicture({})).toBe(false)
    expect(isPicture({ comment_id: '' })).toBe(false)
  })
})

describe('documentFiles', () => {
  it('drops the pictures and keeps the order', () => {
    const list = [row({ id: 'a' }), row({ id: 'b', comment_id: 'c1' }), row({ id: 'c' })]
    expect(documentFiles(list).map((f) => f.id)).toEqual(['a', 'c'])
  })
})

describe('picturesByComment', () => {
  it('groups by message, oldest first, without documents', () => {
    const map = picturesByComment([
      row({ id: 'p2', comment_id: 'c1', created_at: '2026-12-08T10:02:00Z' }),
      row({ id: 'p1', comment_id: 'c1', created_at: '2026-12-08T10:01:00Z' }),
      row({ id: 'p3', comment_id: 'c2' }),
      row({ id: 'd' }),
    ])
    expect(map.size).toBe(2)
    expect(map.get('c1')?.map((f) => f.id)).toEqual(['p1', 'p2'])
    expect(map.get('c2')?.map((f) => f.id)).toEqual(['p3'])
  })
})
