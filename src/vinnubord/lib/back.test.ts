import { describe, expect, it } from 'vitest'
import { closesOnPop, RANK, settle, topLayers, type Layer } from './back'

const layer = (id: number, rank: number): Layer => ({ id, rank, close: () => {} })

describe('topLayers', () => {
  it('orders by rank, the highest first', () => {
    const layers = [layer(1, RANK.item), layer(2, RANK.list), layer(3, RANK.itemReader)]
    expect(topLayers(layers, 3).map((l) => l.id)).toEqual([3, 1, 2])
  })
  it('puts the latest opened first among equals', () => {
    expect(topLayers([layer(1, RANK.menu), layer(2, RANK.menu)], 1).map((l) => l.id)).toEqual([2])
  })
  it('gives at most what there is, and nothing for zero', () => {
    expect(topLayers([layer(1, RANK.item)], 3)).toHaveLength(1)
    expect(topLayers([layer(1, RANK.item)], 0)).toEqual([])
  })
  it('ranks the layers bottom to top', () => {
    const order = [RANK.list, RANK.base, RANK.mineReader, RANK.item, RANK.itemReader, RANK.filters, RANK.newItem, RANK.menu]
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(new Set(order).size).toBe(order.length)
  })
})

describe('settle', () => {
  it('does nothing when the history is as deep as the layers', () => {
    expect(settle(2, 2, false, true)).toEqual({ kind: 'none' })
  })
  it('pushes one entry per missing layer', () => {
    expect(settle(2, 0, false, true)).toEqual({ kind: 'push', from: 0, to: 2 })
  })
  it('never pushes before a touch', () => {
    expect(settle(1, 0, false, false)).toEqual({ kind: 'none' })
  })
  it('goes back when a layer closed on screen, touch or not', () => {
    expect(settle(0, 2, false, true)).toEqual({ kind: 'go', delta: -2 })
    expect(settle(1, 2, false, false)).toEqual({ kind: 'go', delta: -1 })
  })
  it('waits while a traversal of its own is on its way', () => {
    expect(settle(0, 2, true, true)).toEqual({ kind: 'none' })
    expect(settle(2, 0, true, true)).toEqual({ kind: 'none' })
  })
})

describe('closesOnPop', () => {
  it('closes the layers above the entry a user went back to', () => {
    expect(closesOnPop(3, 2, false)).toBe(1)
    expect(closesOnPop(3, 0, false)).toBe(3)
  })
  it('closes nothing after a traversal of its own', () => {
    expect(closesOnPop(1, 0, true)).toBe(0)
  })
  it('closes nothing on a forward press or an equal depth', () => {
    expect(closesOnPop(0, 1, false)).toBe(0)
    expect(closesOnPop(2, 2, false)).toBe(0)
  })
})
