import { describe, it, expect } from 'vitest'
import { announce, onWrite } from './writeBus'
import type { LocalRow } from './localWrites'
import type { Comment } from './types'

const row: LocalRow = {
  list: 'comments',
  row: { id: 'c1', project_id: 'p1' } as Comment,
}

describe('writeBus', () => {
  it('a listener hears a write and stops when removed', () => {
    const heard: LocalRow[][] = []
    const off = onWrite((rows) => heard.push(rows))
    announce([row])
    expect(heard).toEqual([[row]])
    off()
    announce([row])
    expect(heard).toHaveLength(1)
  })
  it('an empty write is not announced', () => {
    let calls = 0
    const off = onWrite(() => { calls += 1 })
    announce([])
    off()
    expect(calls).toBe(0)
  })
  it('two listeners both hear it', () => {
    let a = 0
    let b = 0
    const offA = onWrite(() => { a += 1 })
    const offB = onWrite(() => { b += 1 })
    announce([row])
    offA()
    offB()
    expect([a, b]).toEqual([1, 1])
  })
})
