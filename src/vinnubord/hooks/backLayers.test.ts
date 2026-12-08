// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { RANK } from '../lib/back'
import { backDepth, goBack, openLayer } from './backLayers'

// Long enough for a microtask and for jsdom's history traversal, which is a task.
const tick = () => new Promise((r) => setTimeout(r, 40))
const pos = () => (window.history.state as { hgDepth?: number } | null)?.hgDepth ?? 0
// A touch: after a back press of the user the store adds no entry before one.
const touch = () => window.dispatchEvent(new Event('pointerup'))

describe('backLayers', () => {
  it('gives an open layer one history entry and takes it back on close', async () => {
    const close = openLayer(RANK.item, () => {})
    await tick()
    expect(backDepth()).toBe(1)
    expect(pos()).toBe(1)
    close()
    await tick()
    expect(backDepth()).toBe(0)
    expect(pos()).toBe(0)
  })

  it('keeps the fields already on the entry', async () => {
    window.history.replaceState({ usr: null, key: 'default', idx: 0 }, '')
    const close = openLayer(RANK.item, () => {})
    await tick()
    expect(window.history.state).toEqual({ usr: null, key: 'default', idx: 0, hgDepth: 1 })
    close()
    await tick()
  })

  it('moves nothing when one layer is swapped for another in one turn', async () => {
    const a = openLayer(RANK.newItem, () => {})
    await tick()
    const length = window.history.length
    a()
    const b = openLayer(RANK.item, () => {})
    await tick()
    expect(pos()).toBe(1)
    expect(window.history.length).toBe(length)
    b()
    await tick()
    expect(pos()).toBe(0)
  })

  it('closes the top layer only, on a back press and on goBack', async () => {
    let closedA = 0
    let closedB = 0
    const a = openLayer(RANK.base, () => {
      closedA++
      a()
    })
    const b = openLayer(RANK.item, () => {
      closedB++
      b()
    })
    await tick()
    expect(pos()).toBe(2)
    window.history.back()
    await tick()
    expect([closedA, closedB]).toEqual([0, 1])
    expect(backDepth()).toBe(1)
    expect(pos()).toBe(1)
    goBack()
    await tick()
    expect([closedA, closedB]).toEqual([1, 1])
    expect(pos()).toBe(0)
  })

  it('a layer that opens in the wake of a back waits for a touch', async () => {
    // The test before ended on a back press.
    touch()
    let next: (() => void) | null = null
    const sheet = openLayer(RANK.newItem, () => {
      sheet()
      next = openLayer(RANK.item, () => {})
    })
    await tick()
    window.history.back()
    await tick()
    expect(backDepth()).toBe(1)
    expect(pos()).toBe(0)
    touch()
    await tick()
    expect(pos()).toBe(1)
    next!()
    await tick()
    expect(pos()).toBe(0)
  })

  it('a forward press onto an entry with no layer steps back off it', async () => {
    touch()
    const close = openLayer(RANK.item, () => {})
    await tick()
    close()
    await tick()
    window.history.forward()
    await tick()
    await tick()
    expect(pos()).toBe(0)
  })

  it('a forward press that closes nothing still waits for a touch before an entry is added', async () => {
    touch()
    const first = openLayer(RANK.item, () => {})
    await tick()
    first()
    await tick()
    window.history.forward()
    await tick()
    // The store steps back off the entry with no layer.
    await tick()
    const close = openLayer(RANK.item, () => {})
    await tick()
    expect(pos()).toBe(0)
    touch()
    await tick()
    expect(pos()).toBe(1)
    close()
    await tick()
    expect(pos()).toBe(0)
  })
})
