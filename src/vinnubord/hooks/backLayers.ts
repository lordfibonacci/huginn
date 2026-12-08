import { useEffect, useRef, useSyncExternalStore } from 'react'
import { closesOnPop, settle, topLayers, type Layer } from '../lib/back'

// The open layers and their entries in the browser's history (rules in
// lib/back.ts). One store for the page: a component registers a layer while
// it is open, and the store keeps the history as deep as the layers. The
// entries share the page's URL and carry the depth as hgDepth beside the
// router's own fields, so React Router sees the same location on each.

const KEY = 'hgDepth'
// A traversal of our own that brought no popstate within this is given up;
// the next change settles the history.
const PENDING_MS = 1000

let layers: Layer[] = []
let nextId = 1
// A history.go of our own is on its way.
let pending = false
let pendingTimer: ReturnType<typeof setTimeout> | undefined
let scheduled = false
// False from a back or forward press of the user until the next touch, a
// click or a key: no entry is added in between (Chrome would skip it and the
// next back would leave).
let touched = true
const listeners = new Set<() => void>()

// The depth written on the current entry, 0 on an entry that is not ours.
function pos(): number {
  const state = window.history.state as Record<string, unknown> | null
  const n = state?.[KEY]
  return typeof n === 'number' ? n : 0
}

function run() {
  scheduled = false
  const step = settle(layers.length, pos(), pending, touched)
  if (step.kind === 'push') {
    for (let k = step.from + 1; k <= step.to; k++) {
      window.history.pushState({ ...((window.history.state as object | null) ?? {}), [KEY]: k }, '')
    }
  } else if (step.kind === 'go') {
    pending = true
    pendingTimer = setTimeout(() => {
      pending = false
    }, PENDING_MS)
    window.history.go(step.delta)
  }
}

// After the turn, so a layer swapped for another in one commit moves nothing.
function schedule() {
  if (scheduled) return
  scheduled = true
  queueMicrotask(run)
}

function onPop() {
  const own = pending
  pending = false
  clearTimeout(pendingTimer)
  // A back or forward of the user: no entry is added before the next touch.
  if (!own) touched = false
  const n = closesOnPop(layers.length, pos(), own)
  if (n === 0) {
    schedule()
    return
  }
  for (const layer of topLayers(layers, n)) layer.close()
}

function onTouch() {
  if (touched) return
  touched = true
  schedule()
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', onPop)
  window.addEventListener('pointerup', onTouch, true)
  window.addEventListener('click', onTouch, true)
  window.addEventListener('keydown', onTouch, true)
  // An entry left over from before a reload has no layer: step back off it.
  schedule()
}

function changed() {
  schedule()
  for (const listener of listeners) listener()
}

// Registers an open layer and returns what unregisters it. close must only
// close: it can be called again before the layer is gone.
export function openLayer(rank: number, close: () => void): () => void {
  const layer: Layer = { id: nextId++, rank, close }
  layers = [...layers, layer]
  changed()
  return () => {
    if (!layers.includes(layer)) return
    layers = layers.filter((l) => l !== layer)
    changed()
  }
}

export function backDepth(): number {
  return layers.length
}

// One step back: closes the top layer. Its entry follows on its own.
export function goBack(): void {
  topLayers(layers, 1)[0]?.close()
}

// A layer for as long as open is true. close is read when it is called, so
// an inline function is fine.
export function useBackLayer(open: boolean, rank: number, close: () => void): void {
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!open) return
    return openLayer(rank, () => closeRef.current())
  }, [open, rank])
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// The number of open layers, for the back button of the bottom bar.
export function useBackDepth(): number {
  return useSyncExternalStore(subscribe, backDepth, () => 0)
}
