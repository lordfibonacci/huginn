# Full view panels on phones and back. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task. Full profile (global rules): every task is reviewed, the whole branch gets a Fable review, fix rounds are reviewed too. Steps use checkbox (`- [ ]`) syntax.

**Goal:** On a phone a panel is a page from the top edge down to the bottom bar with nothing to drag, and back (the Android button, the browser's, Esc, a new button in the middle of the bottom bar) closes what is open one step at a time instead of leaving the app.

**Architecture:** What is open lies in layers. A small module store (`hooks/backLayers.ts`) holds the open layers; a component registers one with `useBackLayer(open, rank, close)`. The store keeps the browser's history as deep as the layers: one entry per layer, same URL, the depth written on the entry as `hgDepth`. A popstate onto a shallower entry closes the layers above it. The rules are pure (`lib/back.ts`) and tested. `PanelShell` loses the bottom sheet and becomes a fixed page below 768 px. `BoardPage` lets an item lie over the mine list or a module instead of replacing it.

**Tech Stack:** React 19, TypeScript, React Router 7.14 (`BrowserRouter`, declarative), vitest (jsdom for one store test), Playwright scripts `scripts/hg-top.mjs` and `scripts/hg-shots.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-08-full-syn-og-til-baka-design.md` (Icelandic, approved by Heimir 2026-12-08). Read it first. Huginn cards `50bc49be` and `627c6f1d`.

## Global Constraints

- No migration, no CLI change, no new dependency, no new i18n key.
- Every CSS value is a `--hg-*` token on `:root` at the top of `src/vinnubord/vinnubord.css`; rules read only tokens. No em dashes or hyphen dashes as punctuation, comments included. Code and CSS in this plan are verbatim.
- The store never adds a history entry in the wake of a user's back. Entries are added only from `run()` after a layer registered, and only while `touched` is true. Chrome skips an entry a page adds without a touch (history manipulation intervention), and back would leave the app again.
- Every `close` given to a layer only sets state to closed. Never a toggle: a quick second back may call it twice.
- Phones are below 768 px (`useIsMobile`), narrow is below 1024 px (`useMediaQuery('(max-width: 1023px)')`). The tablet (768 to 1023 px) keeps its look and its list behaviour.
- Build in a worktree: from the main checkout `git worktree add .superpowers/wt/full-syn -b full-syn-og-til-baka`, then in it `npm install` and a copy of `.env`. Never switch the branch of the main checkout.
- Browser checks run on the worktree's preview, port 4182: `npm run build`, `npm run preview -- --port 4182 --strictPort`, `SITE=http://localhost:4182`. Build again before every browser check.
- Before Task 1, on the untouched worktree: `SITE=http://localhost:4182 npm run top:hg` and note the last line, `ok N/N`. Later tasks say how many checks they add to N.
- Commit after every task with the `Co-Authored-By:` trailer of the model that wrote it, push the branch after every task.
- Implementer budget: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Review Focus

1. **The real Android back button.** Scripts press back with `history.back()`, which Chrome never skips. Expected: no `pushState` can run between a user's popstate and the next `pointerup` or `keydown`. Pinned by the store test "a layer that opens in the wake of a back waits for a touch" (Task 2) and by Heimir's device check in the progress doc (Task 8). The reviewer reads every path into `run()`.
2. **Leaving the board with a layer open** (the settings link in the viewer menu, a project switch). Expected: back from the settings page lands on a board with nothing open and no stranded entry. Pinned by the `top:hg` check "back from the settings page lands on a board with nothing open" (Task 6).
3. **A reload with a page open.** Expected: the entry left over from before the reload is stepped off, so the first back is not a dead press. Pinned by the `top:hg` check "a reload with a page open strands no entry" (Task 5).
4. **A double tap on the back button of the bar.** The plus takes its place the moment the last layer closes. Expected: the second tap does not open the new item sheet. Pinned by the `top:hg` check "a double tap on back does not open a new item" (Task 7).
5. **What lies under an item keeps its state.** A half written answer in a reader of the mine list, the folds and the scroll of the list must be there again after the item over it closes. No automated test: the smoke user's mine list may be empty. The Task 5 reviewer confirms by reading that the under layer stays mounted (`.hg-layer`, `hidden`) and is never unmounted while an item is over it.

## Size

| Task | Files | Size | Implementer |
| --- | --- | --- | --- |
| 1. Pure rules | `lib/back.ts`, `lib/back.test.ts`, `lib/keyboard.ts`, `lib/keyboard.test.ts` | S | Sonnet |
| 2. The store and the keyboard hook | `hooks/backLayers.ts`, `hooks/backLayers.test.ts`, `hooks/useKeyboardOpen.ts` | S | Sonnet |
| 3. The panel is a page | `PanelShell.tsx`, `vinnubord.css`, `BoardPage.tsx`, `en.json`, `is.json`, `hg-top.mjs`, `hg-shots.mjs` | M | Opus |
| 4. What the sheet left behind | `lib/sheet.ts`, `lib/sheet.test.ts`, `lib/geometry.ts`, `lib/geometry.test.ts`, `Board.tsx`, `Toast.tsx` | S | Sonnet |
| 5. Layers in BoardPage | `BoardPage.tsx`, `vinnubord.css`, `MinePanel.tsx`, `hg-top.mjs`, `hg-shots.mjs` | M | Opus |
| 6. Menus and the new item sheet | `FilterMenu.tsx`, `NewItemSheet.tsx`, `hg-top.mjs` | S | Sonnet |
| 7. The back button of the bar, the keyboard | `BottomBar.tsx`, `barIcons.tsx`, `BoardPage.tsx`, `vinnubord.css`, `hg-top.mjs` | M | Opus |
| 8. Docs | `CLAUDE.md`, `docs/progress/38-full-syn-og-til-baka.md`, the spec, `src/vinnubord/README.md` | S | Sonnet |

Task 3 touches seven files and is not split: the two json lines and the two script edits delete what `PanelShell` stops rendering in the same task, and a split would leave a check asserting a class that is gone. Task 4 touches six files, all deletions and comments of one dead feature.

Paths in the table are under `src/vinnubord/` (`components/`, `pages/`, `lib/`, `hooks/`), `src/shared/i18n/locales/` and `scripts/`.

---

### Task 1: Pure rules

**Files:**
- Create: `src/vinnubord/lib/back.ts`, `src/vinnubord/lib/back.test.ts`, `src/vinnubord/lib/keyboard.ts`, `src/vinnubord/lib/keyboard.test.ts`

**Interfaces:**
- Produces: `RANK`, `type Layer = { id: number; rank: number; close: () => void }`, `topLayers(layers, n): Layer[]`, `type Step`, `settle(depth, pos, pending, canPush): Step`, `closesOnPop(depth, pos, own): number`, `KEYBOARD_MIN_PX`, `keyboardUp(height, tallest): boolean`.

- [ ] **Step 1: the failing tests.** `src/vinnubord/lib/back.test.ts`:

```ts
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
```

`src/vinnubord/lib/keyboard.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { KEYBOARD_MIN_PX, keyboardUp } from './keyboard'

describe('keyboardUp', () => {
  it('is down at full height', () => {
    expect(keyboardUp(844, 844)).toBe(false)
  })
  it('is down when only the address bar moved', () => {
    expect(keyboardUp(784, 844)).toBe(false)
  })
  it('is down at the threshold itself and up past it', () => {
    expect(keyboardUp(844 - KEYBOARD_MIN_PX, 844)).toBe(false)
    expect(keyboardUp(844 - KEYBOARD_MIN_PX - 1, 844)).toBe(true)
  })
  it('is up with a keyboard', () => {
    expect(keyboardUp(500, 844)).toBe(true)
  })
})
```

- [ ] **Step 2: run them.** `npx vitest run src/vinnubord/lib/back.test.ts src/vinnubord/lib/keyboard.test.ts`. Expected: both files fail, the modules do not exist.

- [ ] **Step 3: `src/vinnubord/lib/back.ts`.**

```ts
// What is open lies in layers: the list on a narrow screen, the panel, a
// reader, a sheet, a menu. A layer is registered while it is open (the store
// is hooks/backLayers.ts). Back, whichever way it is pressed (the Android
// button, the browser's, Esc, the button of the phone bottom bar), closes the
// top one. Each open layer has one entry in the browser's history, so the
// history is as deep as the layers and a back press never leaves the app
// while something is open.

// A higher rank lies above. Among layers of one rank the latest opened is on top.
export const RANK = {
  // The list, below 1024 px only, where it covers the board.
  list: 10,
  // Hjá þér, a module or a box.
  base: 20,
  // The reader of an action or a question in Hjá þér.
  mineReader: 30,
  // The panel of an item, alone or over the base.
  item: 40,
  // The reader of a file or an action in the item panel.
  itemReader: 50,
  filters: 60,
  newItem: 70,
  // A dropdown: the viewer menu, Pakki, Tögg, Sýn.
  menu: 80,
} as const

export type Layer = { id: number; rank: number; close: () => void }

// The top n layers, the top one first.
export function topLayers(layers: readonly Layer[], n: number): Layer[] {
  return [...layers].sort((a, b) => b.rank - a.rank || b.id - a.id).slice(0, Math.max(0, n))
}

export type Step = { kind: 'none' } | { kind: 'push'; from: number; to: number } | { kind: 'go'; delta: number }

// What the history has to do so that it is as deep as the layers. depth is
// the number of open layers, pos the depth written on the current entry.
// Nothing while a traversal of our own is on its way (pending). A push needs
// a touch since the user's last back (canPush): Chrome skips an entry a page
// adds without one, so a layer that opens in the wake of a back gets its
// entry at the next touch. Going back needs no touch.
export function settle(depth: number, pos: number, pending: boolean, canPush: boolean): Step {
  if (pending || depth === pos) return { kind: 'none' }
  if (depth > pos) return canPush ? { kind: 'push', from: pos, to: depth } : { kind: 'none' }
  return { kind: 'go', delta: depth - pos }
}

// How many layers a popstate closes: those above the entry the user went back
// to. A traversal of our own (own) closes nothing, the layers closed first.
export function closesOnPop(depth: number, pos: number, own: boolean): number {
  return !own && pos < depth ? depth - pos : 0
}
```

- [ ] **Step 4: `src/vinnubord/lib/keyboard.ts`.**

```ts
// The on screen keyboard is up when the visual viewport is more than this
// much lower than the tallest it has been at this width. The address bar of a
// phone browser moves the height by about 60 px, a keyboard by 250 px or more.
export const KEYBOARD_MIN_PX = 150

export function keyboardUp(height: number, tallest: number): boolean {
  return tallest - height > KEYBOARD_MIN_PX
}
```

- [ ] **Step 5: verify.** `npx vitest run src/vinnubord/lib/back.test.ts src/vinnubord/lib/keyboard.test.ts` passes, `npm run build` is green. Nothing else needs checking by the implementer.

- [ ] **Step 6: commit.** `feat(vinnubord): the rules of back, layers and the keyboard threshold`.

---

### Task 2: The store and the keyboard hook

**Files:**
- Create: `src/vinnubord/hooks/backLayers.ts`, `src/vinnubord/hooks/backLayers.test.ts`, `src/vinnubord/hooks/useKeyboardOpen.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `openLayer(rank: number, close: () => void): () => void`, `backDepth(): number`, `goBack(): void`, `useBackLayer(open: boolean, rank: number, close: () => void): void`, `useBackDepth(): number`, `useKeyboardOpen(on: boolean): boolean`.

- [ ] **Step 1: the failing test.** `src/vinnubord/hooks/backLayers.test.ts`. The module is one store for the whole file, so every test closes what it opened.

```ts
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
})
```

- [ ] **Step 2: run it.** `npx vitest run src/vinnubord/hooks/backLayers.test.ts`. Expected: fails, the module does not exist.

- [ ] **Step 3: `src/vinnubord/hooks/backLayers.ts`.**

```ts
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { closesOnPop, settle, topLayers, type Layer } from '../lib/back'

// The open layers and their entries in the browser's history (rules in
// lib/back.ts). One store for the page: a component registers a layer while
// it is open, and the store keeps the history as deep as the layers. The
// entries share the page's URL and carry the depth as hgDepth beside the
// router's own fields, so React Router sees the same location on each.

const KEY = 'hgDepth'
// A traversal of our own that brought no popstate within this is given up.
const PENDING_MS = 1000

let layers: Layer[] = []
let nextId = 1
// A history.go of our own is on its way.
let pending = false
let pendingTimer: ReturnType<typeof setTimeout> | undefined
let scheduled = false
// False from a back press of the user until the next touch or key: no entry
// is added in between (Chrome would skip it and the next back would leave).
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
      schedule()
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
  const n = closesOnPop(layers.length, pos(), own)
  if (n === 0) {
    schedule()
    return
  }
  touched = false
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
```

- [ ] **Step 4: run the test.** `npx vitest run src/vinnubord/hooks/backLayers.test.ts` passes. If jsdom's traversal needs longer than the tick, lengthen the tick, never loosen an assertion. If an assertion cannot hold in jsdom at all, stop and report it with the output.

- [ ] **Step 5: `src/vinnubord/hooks/useKeyboardOpen.ts`.**

```ts
import { useEffect, useState } from 'react'
import { keyboardUp } from '../lib/keyboard'

// True while the on screen keyboard is up, read from the visual viewport: the
// height against the tallest it has been at this width (lib/keyboard.ts). A
// turn of the phone starts over, and a pinch zoomed page is left alone. Read
// from the viewport and not from focus, so a button pressed while the
// keyboard closes does not move under the finger.
export function useKeyboardOpen(on: boolean): boolean {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) {
      setUp(false)
      return
    }
    let width = vv.width
    let tallest = vv.height
    const read = () => {
      if (vv.scale !== 1) return
      if (vv.width !== width) {
        width = vv.width
        tallest = vv.height
      }
      tallest = Math.max(tallest, vv.height)
      setUp(keyboardUp(vv.height, tallest))
    }
    vv.addEventListener('resize', read)
    return () => vv.removeEventListener('resize', read)
  }, [on])
  return up
}
```

- [ ] **Step 6: verify.** `npm run test` passes whole, `npm run build` is green. Nothing else needs checking by the implementer: nothing imports the two hooks yet.

- [ ] **Step 7: commit.** `feat(vinnubord): the store of open layers and their history entries, the keyboard hook`.

---

### Task 3: The panel is a page

**Files:**
- Modify: `src/vinnubord/components/PanelShell.tsx` (whole file), `src/vinnubord/vinnubord.css`, `src/vinnubord/pages/BoardPage.tsx` (the `PanelShell` props), `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/is.json`, `scripts/hg-top.mjs`, `scripts/hg-shots.mjs`

**Interfaces:**
- Produces: `PanelShell` props `{ open: boolean; onBack: () => void; label: string; children: ReactNode; wide?: boolean }` (no `onClose`, no `onEscape`). Class `hg-panel-page` in place of `hg-panel-sheet`.

- [ ] **Step 1: `PanelShell.tsx`.** Replace the whole file with:

```tsx
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useIsMobile } from '../../shared/hooks/useIsMobile'

type Props = {
  open: boolean
  // Esc: one step back. The reader closes before the panel, and an item
  // opened from Hjá þér or a module before what it was opened from.
  onBack: () => void
  // Accessible name of the panel.
  label: string
  children: ReactNode
  // A reader is open: the side panel takes the wider reader width.
  wide?: boolean
}

// How long closed content stays mounted so it can slide out. Matches
// --hg-dur-panel; with reduced motion the slide is instant anyway.
const EXIT_MS = 450

// The panel frame. From 768 px a fixed layer on the right that slides in.
// Below that a page: from the top edge of the screen down to the bottom bar,
// over the top bar, with the same slide. Nothing is dragged; the back button
// of the bottom bar, the phone's own back and Esc close it. Rendered outside
// the board, so pointer events here never reach the viewport or the card
// drag; the data-panel mark is kept for Board's click guard anyway.
export function PanelShell({ open, onBack, label, children, wide = false }: Props) {
  const narrow = useIsMobile()

  // Keep the last content while the panel slides out, then unmount it so a
  // later open starts fresh.
  const last = useRef<ReactNode>(null)
  if (open) last.current = children
  const [linger, setLinger] = useState(open)
  useEffect(() => {
    if (open) {
      setLinger(true)
      return
    }
    const timer = setTimeout(() => setLinger(false), EXIT_MS)
    return () => clearTimeout(timer)
  }, [open])
  const content = open ? children : linger ? last.current : null
  // The lingering content keeps its width too, so a reader closed with the
  // panel slides out wide instead of narrowing on the way.
  const lastWide = useRef(wide)
  if (open) lastWide.current = wide
  const isWide = open ? wide : linger && lastWide.current

  // Esc goes one step back. Inside a text field it only leaves the field, so
  // a half written answer or comment is not thrown away by a stray key.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const target = e.target as HTMLElement | null
      if (target?.closest?.('input, textarea, select')) {
        target.blur()
        return
      }
      onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onBack])

  const cls = ['hg-panel', narrow ? 'hg-panel-page' : 'hg-panel-side', open ? 'hg-panel-open' : '', isWide ? 'hg-panel-wide' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <aside className={cls} data-panel="" aria-label={label} aria-hidden={!open || undefined} inert={!open}>
      {content}
    </aside>
  )
}
```

- [ ] **Step 2: `BoardPage.tsx`, the props.** On `<PanelShell`, delete the line `onClose={closePanel}` and replace the whole `onEscape={ ... }` prop (through its closing brace) with:

```tsx
        onBack={mineReading !== null ? closeMineReader : readerAction ? closeActionReader : readerOpen ? closeReader : closePanel}
```

- [ ] **Step 3: tokens.** In `src/vinnubord/vinnubord.css` replace the comment `/* ---------- Side panel and bottom sheet ---------- */` with `/* ---------- Side panel and phone page ---------- */`, and in that group replace these seven lines:

```css
  --hg-sheet-top: 48px;
  --hg-sheet-grip-w: 40px;
  --hg-sheet-grip-h: 5px;
  --hg-sheet-grip: rgba(255, 255, 255, 0.22);
  /* The close button at the right end of the handle row. */
  --hg-sheet-close-inset: 8px;
  --hg-radius-sheet: 22px;
```

with:

```css
  /* The phone page is opaque: it covers the board and the top bar. */
  --hg-page-bg: rgb(22, 30, 43);
  /* The filter and new item sheets of a phone start this far below the top. */
  --hg-sheet-top: 48px;
  --hg-radius-sheet: 22px;
```

- [ ] **Step 4: the page rules.** Replace the heading comment `/* ---------- Side panel (from 768 px) and bottom sheet (below) ---------- */` with `/* ---------- Side panel (from 768 px) and phone page (below) ---------- */`. Then replace everything from the comment that begins `/* The sheet is anchored above the bottom bar at full height and pushed down` through the line `.hg-panel-dragging .hg-sheet-handle { cursor: grabbing; }` (the `.hg-panel-sheet` rules, `.hg-sheet-handle`, `.hg-sheet-close` and the dragging rules) with:

```css
/* Below 768 px the panel is a page: from the top edge of the screen down to
   the bottom bar, over the top bar, opaque. Nothing is dragged. It opens and
   closes with the slide of the side panel. The bottom bar carries the safe
   area at the bottom, so nothing inside adds it again. */
.hg-panel-page {
  top: 0; left: 0; right: 0; bottom: var(--hg-bot-total); border: none; box-shadow: none;
  background: var(--hg-page-bg); backdrop-filter: none; -webkit-backdrop-filter: none;
  padding: var(--hg-safe-top) var(--hg-safe-right) 0 var(--hg-safe-left);
  opacity: 0; transform: translateX(var(--hg-panel-slide));
  transition: transform var(--hg-dur-panel) var(--hg-ease), opacity var(--hg-dur-panel) var(--hg-ease);
  --hg-safe-bottom: 0px;
}
.hg-panel-page.hg-panel-open { opacity: 1; transform: none; }
```

Delete the line `.hg-panel-sheet .hg-pn-head { padding-top: 0; }` (the head takes `--hg-panel-pad-top` now that no handle row is above it).

- [ ] **Step 5: what named the sheet.** In the same file:
  - In the selector list `.hg-search-icon, .hg-icon-btn svg, .hg-new svg, .hg-new-file-remove svg, .hg-sheet-close svg {` remove `, .hg-sheet-close svg`.
  - Replace the comment above `.hg-toast-wrap {` (from `/* New item toast, inside the board area:` through `even a full height sheet covers it rather than the other way round. */`) with:

```css
/* New item toast, inside the board area: centred above the control row, a
   tap opens the item. With the side panel open it moves left of the panel.
   Its z-index is below the panel's, so on a phone the panel page covers it. */
```

  - Delete the rule `@media (max-width: 767px) { .hg-toast-wrap.hg-toast-panel { top: var(--hg-control-inset); bottom: auto; } }` (three lines).
  - In the comment above `.hg-top {` replace `(--hg-menu-z) open above the side panel, while the phone panel sheet at full` and the next line `height still covers the lowest pixels of the bar. */` with `(--hg-menu-z) open above the side panel, while the phone panel page` and `(--hg-panel-z) covers the bar itself. */`.
  - Replace `sit under the panel. The phone sheet uses --hg-sheet-top. */` with `sit under the panel. The phone page starts at the top edge of the screen. */`.
  - In the `Bottom bar (phones)` token group replace the comment `/* The bar with its safe area. A phone panel sheet ends above it. Resolved` and its two following lines with:

```css
  /* The bar with its safe area. A phone panel page ends above it. Resolved
     here on :root, so a page that sets --hg-safe-bottom to 0 still reads the
     real inset through it. */
```

  and the comment `/* Above the panel sheet (--hg-panel-z), so a sheet sliding closed passes` and its following line with:

```css
  /* Above the panel page (--hg-panel-z), below the menus and the filter and
     new item sheets. */
```

  - In the comment above `.hg-bot {` replace `the board ends above it. The panel sheet (a card, Hjá þér) ends above it` and the next line `too and passes behind it (--hg-bot-z over --hg-panel-z); the filter and` with `the board ends above it. The panel page (a card, Hjá þér) ends above it` and `too (--hg-bot-z over --hg-panel-z); the filter and`.

  Then `grep -n "hg-panel-sheet\|hg-sheet-handle\|hg-sheet-close\|hg-panel-dragging\|hg-sheet-offset\|hg-sheet-grip" src scripts -r`, run after Steps 7 and 8, prints one line only: the new check of Step 7, which asserts that the handle and the close button are gone.

- [ ] **Step 6: the string.** Remove the line `"sheetHandle": "Drag up or down, drag down to close",` from `en.json` and the line `"sheetHandle": "Dragðu upp eða niður, dragðu niður til að loka",` from `is.json`, by hand. Do not run `npm run translate`.

- [ ] **Step 7: `scripts/hg-top.mjs`.** In `phone()` replace these three lines:

```js
  await page.evaluate(() => { document.querySelector('.hg-panel-open').style.transform = 'translateY(40px)' })
  check(w, 'the bottom bar lies above the sheet', await page.evaluate((y) => document.elementFromPoint(innerWidth / 2, y)?.closest('.hg-bot') != null, mn.bot.top + 10))
  await page.evaluate(() => { document.querySelector('.hg-panel-open').style.transform = '' })
```

with:

```js
  // Heimir 2026-12-08: on a phone the panel is a page from the top edge down to the bar, with nothing to drag.
  check(w, 'the panel is a page from the top edge', mn.panel !== null && Math.abs(mn.panel.top) <= 1 && mn.panel.left === 0 && mn.panel.right === mn.vw && (await page.locator('.hg-sheet-handle, .hg-sheet-close').count()) === 0, JSON.stringify({ panel: mn.panel }))
```

- [ ] **Step 8: `scripts/hg-shots.mjs`.** In `shots()` delete the block that drags the handle, from `const handleEl = page.locator('.hg-sheet-handle')` through the closing brace of `if (handle) {` (the `5b-panel-half` shot).

- [ ] **Step 9: verify.** `npm run test`, `npm run build`, preview on 4182, `SITE=http://localhost:4182 npm run top:hg phone` (no FAIL), `SITE=http://localhost:4182 npm run shots:hg phone` (runs to the end). Read `.playwright-mcp/shots/phone-5-panel.png`, `phone-11-reader.png` and `phone-14-mine.png`: the panel starts at the top edge of the screen, the top bar is not seen, there is no handle and no X, and the five buttons of the bottom bar show whole under it. Nothing else needs checking by the implementer.

- [ ] **Step 10: commit.** `feat(vinnubord): on a phone the panel is a page from the top edge, nothing to drag`.

---

### Task 4: What the sheet left behind

**Files:**
- Delete: `src/vinnubord/lib/sheet.ts`, `src/vinnubord/lib/sheet.test.ts`
- Modify: `src/vinnubord/lib/geometry.ts`, `src/vinnubord/lib/geometry.test.ts`, `src/vinnubord/components/Board.tsx`, `src/vinnubord/components/Toast.tsx`

**Interfaces:**
- Produces: `freeRect(cover: { list: number; panel: number }, base?: Padding): Padding` (the `size` argument and `cover.sheet` are gone).

- [ ] **Step 1: the tests.** In `src/vinnubord/lib/geometry.test.ts` replace the whole `describe('freeRect', ...)` block with:

```ts
describe('freeRect', () => {
  const base = { top: 90, left: 40, right: 40, bottom: 60 }
  it('adds the list on the left and the panel on the right', () => {
    expect(freeRect({ list: 320, panel: 476 }, base)).toEqual({ top: 90, left: 360, right: 516, bottom: 60 })
  })
  it('keeps the base when nothing covers the board', () => {
    expect(freeRect({ list: 0, panel: 0 }, base)).toEqual(base)
  })
})
```

Run `npx vitest run src/vinnubord/lib/geometry.test.ts`: the build of the test fails on the argument count (or the first test fails).

- [ ] **Step 2: `geometry.ts`.** Delete the line `import { SHEET_HALF } from './sheet'`. Replace the comment above `freeRect` and the function with:

```ts
// The padding that leaves out what covers the board: the list drawer on the
// left and the side panel on the right. On a phone the panel is a page over
// the whole board, so nothing is left out for it.
export function freeRect(cover: { list: number; panel: number }, base: Padding = DEFAULT_PADDING): Padding {
  return { top: base.top, left: base.left + cover.list, right: base.right + cover.panel, bottom: base.bottom }
}
```

- [ ] **Step 3: `Board.tsx`.** Replace the comment above `const padding = useCallback(` and the callback with:

```tsx
  // Padding of the free area: the list drawer on the left and the side panel
  // on the right (from 768 px, the reader width while a reader is open). The
  // CSS tokens are read, so a restyle moves the free area with the surfaces.
  const padding = useCallback(
    (panel: boolean): Padding => {
      const root = getComputedStyle(document.documentElement)
      const phone = window.matchMedia('(max-width: 767px)').matches
      const list = listOpen ? parsePx(root.getPropertyValue('--hg-list-w')) : 0
      const panelW = panel && !phone ? parsePx(root.getPropertyValue(panelWide ? '--hg-panel-w-reader' : '--hg-panel-w')) + parsePx(root.getPropertyValue('--hg-panel-inset')) : 0
      return freeRect({ list, panel: panelW }, DEFAULT_PADDING)
    },
    [listOpen, panelWide],
  )
```

In the props type replace the comment `// An item or module panel is open on the right (a sheet on a phone).` with `// An item or module panel is open on the right (a page over the board on a phone).`

- [ ] **Step 4: `Toast.tsx`.** Replace the comment `// The side panel or bottom sheet is open: the toast moves out of its way.` with `// The side panel is open: the toast moves left of it. On a phone the panel page covers the toast.`

- [ ] **Step 5: delete** `src/vinnubord/lib/sheet.ts` and `src/vinnubord/lib/sheet.test.ts` (`git rm`).

- [ ] **Step 6: verify.** `grep -rn "lib/sheet\|SHEET_HALF\|sheetFraction\|snapSheet\|OPEN_STOP" src scripts cli` prints nothing. `npm run test` passes, `npm run build` is green. Nothing else needs checking by the implementer.

- [ ] **Step 7: commit.** `refactor(vinnubord): the sheet stops and the half sheet padding are gone`.

---

### Task 5: Layers in BoardPage

**Files:**
- Modify: `src/vinnubord/pages/BoardPage.tsx`, `src/vinnubord/vinnubord.css`, `src/vinnubord/components/MinePanel.tsx` (one comment), `scripts/hg-top.mjs`, `scripts/hg-shots.mjs`

**Interfaces:**
- Consumes: `useBackLayer`, `goBack` (Task 2), `RANK` (Task 1), `PanelShell` `onBack` (Task 3).
- Produces: class `hg-layer`. `BoardPage` state rule: `selectedId` may be set while `mineOpen` or `openModuleId` is set (the item lies over it).

- [ ] **Step 1: imports.** In `BoardPage.tsx` add `import { goBack, useBackLayer } from '../hooks/backLayers'` and `import { RANK } from '../lib/back'`.

- [ ] **Step 2: opening over.** Replace the two comment lines above `const select = useCallback(` (`// An item, a module, a box and the mine list never share the panel: choosing one` and the next line) with:

```tsx
  // A press on the board starts from scratch: an item, a module, a box or the
  // mine list chosen this way clears the others, and null (the empty board)
  // clears them all. An item opened from the mine list, its reader or a module
  // panel lies over it instead (openOver).
```

After the `openZone` callback add:

```tsx
  // An item over what the panel holds: the mine list, its reader or the module
  // stays as it was under the item and shows again when the item closes.
  const openOver = useCallback((id: string) => setSelectedId(id), [])
```

- [ ] **Step 3: `toggleMine`.** Replace the comment above it and the callback with:

```tsx
  // The Hjá þér button. With the list on top it closes it. With an item over
  // the list it closes the item and the list's reader, so the list shows.
  // Otherwise it opens the list and closes whatever the panel held.
  const toggleMine = useCallback(() => {
    if (mineOpen && selectedId !== null) {
      setSelectedId(null)
      setMineReading(null)
      return
    }
    if (mineOpen) {
      setMineOpen(false)
      setMineReading(null)
      return
    }
    select(null)
    setMineOpen(true)
  }, [mineOpen, selectedId, select])
```

- [ ] **Step 4: `pick`.** Replace the comment above `const pick = useCallback(` and the callback with:

```tsx
  // A list row: open the panel and glide the board to the card. over is an
  // item of the mine list or a module panel, which lies over it. On a tablet
  // the list covers the board beside the side panel, so it closes; on a phone
  // it stays under the panel page, and back lands on it.
  const pick = useCallback(
    (id: string, over = false) => {
      const pack = packOfItem(id)
      if (pack && foldedPacks.has(pack)) {
        expandPack(pack)
        pendingReveal.current = id
      }
      if (narrow && !phone) hideList()
      if (over) openOver(id)
      else select(id)
      if (pendingReveal.current !== id) boardRef.current?.reveal(id)
    },
    [narrow, phone, hideList, select, openOver, packOfItem, foldedPacks, expandPack],
  )
  const pickOver = useCallback((id: string) => pick(id, true), [pick])
```

- [ ] **Step 5: the layers.** Directly after the line `const panelOpen = selectedId !== null || openModuleId !== null || openZoneId !== null || mineOpen` add:

```tsx
  // What is open, as layers for back (lib/back.ts, hooks/backLayers.ts). Each
  // close only closes its own layer, and only sets state: never a toggle.
  const closeBase = useCallback(() => {
    setMineOpen(false)
    setMineReading(null)
    setOpenModuleId(null)
    setOpenZoneId(null)
    setJustCreatedZone(null)
  }, [])
  const closeItem = useCallback(() => setSelectedId(null), [])
  const closeItemReader = useCallback(() => {
    setReaderFileId(null)
    setReaderActionId(null)
  }, [])
  useBackLayer(narrow && listPrefs.open, RANK.list, closeList)
  useBackLayer(mineOpen || openModuleId !== null || openZoneId !== null, RANK.base, closeBase)
  useBackLayer(mineReading !== null, RANK.mineReader, closeMineReader)
  useBackLayer(selectedId !== null, RANK.item, closeItem)
  useBackLayer(readerFileId !== null || readerActionId !== null, RANK.itemReader, closeItemReader)
  useBackLayer(filtersOpen, RANK.filters, closeFilters)
```

- [ ] **Step 6: the reader width and the list.** Replace the comment and the line `const wideReader = readerOpen || readerAction !== null || mineReading !== null` with:

```tsx
  // The reader on top widens the panel: the item's own, or the mine list's
  // when no item lies over it.
  const wideReader = selectedItem !== null ? readerOpen || readerAction !== null : mineReading !== null
```

and the comment and the line `const listShown = listPrefs.open && !wideReader` with:

```tsx
  // The wide reader panel and the list do not fit side by side, so the list is
  // hidden while a reader is open, without touching the stored list pref. On a
  // phone the list stays mounted under the panel page, so its scroll is there
  // when back lands on it.
  const listShown = listPrefs.open && (phone || !wideReader)
```

- [ ] **Step 7: the panel.** Replace the whole `<PanelShell ...> ... </PanelShell>` element with:

```tsx
      <PanelShell
        open={mineOpen || selectedItem !== null || openModuleRow !== null || openZoneRow !== null}
        onBack={goBack}
        wide={wideReader}
        label={
          selectedItem
            ? t('vinnubord.panel.label')
            : mineOpen
              ? t('vinnubord.mine.label')
              : openZoneRow
                ? t('vinnubord.zone.panelLabel')
                : openModuleRow
                  ? t('vinnubord.panel.moduleLabel')
                  : t('vinnubord.panel.label')
        }
      >
        {/* What an item was opened from stays mounted under it, hidden, so its
            scroll, folds and drafts are there again when the item closes. */}
        {mineOpen && (
          <div key="mine" className="hg-layer" hidden={selectedItem !== null}>
            <MinePanel
              data={data}
              viewerId={user.id}
              day={day}
              now={now}
              reading={mineReading}
              onRead={setMineReading}
              onOpenItem={pickOver}
            />
          </div>
        )}
        {openModuleRow && (
          <div key={`module:${openModuleRow.id}`} className="hg-layer" hidden={selectedItem !== null}>
            <ModulePanel data={data} module={openModuleRow} viewerId={user.id} day={day} onSelectItem={pickOver} />
          </div>
        )}
        {selectedItem ? (
          <ItemPanel
            key={`item:${selectedItem.id}`}
            data={data}
            item={selectedItem}
            viewerId={user.id}
            day={day}
            readerFile={readerFile}
            onReader={setReaderFileId}
            readerAction={readerAction}
            onActionReader={setReaderActionId}
          />
        ) : openZoneRow ? (
          <ZonePanel
            key={`zone:${openZoneRow.id}`}
            zone={openZoneRow}
            focusTitle={justCreatedZone === openZoneRow.id}
            onDeleted={closePanel}
            onReload={reload}
          />
        ) : null}
      </PanelShell>
```

`ListDrawer` keeps `onPick={pick}`. In the `BottomBar` props replace the comment `// On a phone the bar shows while a sheet is open, so list and search` and its next line `// close the sheet first.` with `// On a phone the bar shows under an open panel page, so list and search` and `// close the page first.` At the top of the file replace `// board with all the remaining height, the side panel (bottom sheet on narrow` with `// board with all the remaining height, the side panel (a page on a phone, see` and fix the following line so the sentence reads `... the side panel (a page on a phone, see PanelShell) for the selected item or the opened module, and the new item sheet.`

- [ ] **Step 8: `vinnubord.css`.** After the rule `.hg-panel-page.hg-panel-open { opacity: 1; transform: none; }` add:

```css
/* A panel that lies under an item opened from it (Hjá þér, a module): it
   stays mounted and takes no box of its own, hidden while the item is over it. */
.hg-layer { display: contents; }
.hg-layer[hidden] { display: none; }
```

- [ ] **Step 9: `MinePanel.tsx`.** Replace the prop comment `// Closes the list and opens the card.` with `// Opens the card over the list, which stays mounted under it.`

- [ ] **Step 10: `scripts/hg-top.mjs`, the side panel.** In `panelCheck` replace the two last lines (`await page.locator('.hg-mine-btn').click()` and `await page.waitForTimeout(400)`) with:

```js
  await page.evaluate(() => history.back())
  await page.waitForTimeout(600)
  check(w, 'back closes the side panel and stays on the board', (await page.locator('.hg-panel-open').count()) === 0 && page.url().endsWith('/p/metta') && (await page.evaluate(() => history.state?.hgDepth ?? 0)) === 0, page.url())
```

- [ ] **Step 11: `scripts/hg-top.mjs`, the phone.** In `phone()`, directly before the line `await menuCheck(page, w)`, add:

```js
  // Back closes the top layer, one at a time, and never leaves the board.
  const depth = () => page.evaluate(() => history.state?.hgDepth ?? 0)
  const back = async () => {
    await page.evaluate(() => history.back())
    await page.waitForTimeout(600)
  }
  await page.locator('.hg-bot-list').click()
  await page.waitForSelector('.hg-list')
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'the list and the mine list are two entries', (await depth()) === 2, String(await depth()))
  await back()
  check(w, 'back closes the mine list and the list shows', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-list').isVisible()) && (await depth()) === 1, String(await depth()))
  await back()
  check(w, 'back closes the list and stays on the board', (await page.locator('.hg-list').count()) === 0 && page.url().endsWith('/p/metta') && (await depth()) === 0, page.url())
  await page.locator('.hg-bot-filter').click()
  await page.waitForTimeout(500)
  await back()
  check(w, 'back closes the filter sheet', (await page.locator('.hg-filter-head').count()) === 0 && (await depth()) === 0, String(await depth()))
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  check(w, 'a layer closed on screen takes its entry back', (await depth()) === 0, String(await depth()))
```

and directly after the line `await menuCheck(page, w)` in `phone()` add:

```js
  if (w === 390) {
    // Review Focus 3: the entry of a page left open over a reload has no layer.
    await page.locator('.hg-bot-mine').click()
    await page.waitForTimeout(600)
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('.hg-top .hg-count', { timeout: 30000 })
    await page.waitForTimeout(800)
    check(w, 'a reload with a page open strands no entry', (await depth()) === 0 && (await page.locator('.hg-panel-open').count()) === 0, String(await depth()))
  }
```

- [ ] **Step 12: `scripts/hg-shots.mjs`.** On a phone the list now stays open under the panel page, so a list row cannot be clicked while a panel is open. Above `async function shots(` add:

```js
// Esc goes one step back, and in a field it only leaves the field: press it
// until no panel is open. On a phone the list lies under an open panel page,
// and a row there cannot be clicked before the page is closed.
async function closePanels(page) {
  for (let i = 0; i < 5 && (await page.locator('.hg-panel-open').count()); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
  }
}
```

In `shots()`:
  - Replace the comment `// One Esc only leaves a focused field (PanelShell), so press it until the` with its next line and the `for` loop under it (through its closing brace) with `await closePanels(page)`.
  - Directly after the line `await shot('9-list-pick')` add:

```js
  if (name === 'phone') {
    // One step back: the card closes and the list it was picked from is there again.
    await page.evaluate(() => history.back())
    await page.waitForTimeout(700)
    const onList = (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-list').isVisible())
    console.log(name, onList ? 'ok   back from a card lands on the list' : 'FAIL back from a card did not land on the list')
    await shot('9b-back-to-list')
    await page.locator('.hg-list-row').first().click()
    await page.waitForTimeout(1000)
  }
```

  - In the Markdown loop replace the body of `if (i > 0) {` up to and including the closing brace of its inner `if (!(await page.locator('.hg-list').isVisible())) {` with:

```js
      await closePanels(page)
      if (!(await page.locator('.hg-list').isVisible())) {
        await page.locator('.hg-list-btn, .hg-bot-list').click()
        await page.waitForTimeout(500)
      }
```

  - Before the action loop replace the two lines `await page.keyboard.press('Escape')` and `await page.waitForTimeout(500)` that stand directly above `let actRow = null` with `await closePanels(page)`, and in the action loop replace the whole first `if (!(await page.locator('.hg-list').isVisible())) { ... }` block with:

```js
    await closePanels(page)
    if (!(await page.locator('.hg-list').isVisible())) {
      await page.locator('.hg-list-btn, .hg-bot-list').click()
      await page.waitForTimeout(500)
    }
```

  - Before the mine block replace the two lines `await page.keyboard.press('Escape')` and `await page.waitForTimeout(500)` that stand directly above `const mineBtn = ` with `await closePanels(page)`.

- [ ] **Step 13: verify.** `npm run test`, `npm run build`, preview on 4182. `SITE=http://localhost:4182 npm run top:hg`: no FAIL, last line `ok M/M` with M = N + 24 (8 widths from 768 px gain one, the three phone widths gain five each, 390 gains the reload check). `SITE=http://localhost:4182 npm run shots:hg phone` and `SITE=http://localhost:4182 npm run shots:hg tablet` run to the end; the phone run prints `ok   back from a card lands on the list`. Read `phone-9b-back-to-list.png` (the list, no panel) and `phone-9-list-pick.png` (the card page). Nothing else needs checking by the implementer.

- [ ] **Step 14: commit.** `feat(vinnubord): back closes the top layer, an item lies over Hjá þér and a module`.

---

### Task 6: Menus and the new item sheet

**Files:**
- Modify: `src/vinnubord/components/FilterMenu.tsx` (`useDismiss`), `src/vinnubord/components/NewItemSheet.tsx`, `scripts/hg-top.mjs`

**Interfaces:**
- Consumes: `useBackLayer` (Task 2), `RANK.menu`, `RANK.newItem` (Task 1).

- [ ] **Step 1: `FilterMenu.tsx`.** Add `import { useBackLayer } from '../hooks/backLayers'` and `import { RANK } from '../lib/back'`. Replace the comment above `useDismiss` and add the first line of its body:

```tsx
// Closes a dropdown on a pointer down outside root, on Esc and on back (an
// open dropdown is a layer, lib/back.ts). Esc is caught in the capture phase
// and stopped there, so it closes only the menu and not the side panel
// behind it.
export function useDismiss(root: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useBackLayer(open, RANK.menu, close)
```

The rest of the function is unchanged. Its three callers pass a `close` that only sets state to closed (`setOpen(false)`); confirm that by reading `FilterMenu`, `ViewMenu` and the viewer menu in `TopBar`, and report a caller that toggles instead.

- [ ] **Step 2: `NewItemSheet.tsx`.** Add the same two imports. In `Sheet`, directly after the `finish` callback, add:

```tsx
  // Back closes the sheet the way Esc does, and never mid save. After the
  // item exists, closing opens it.
  useBackLayer(true, RANK.newItem, () => {
    if (!busy) finish()
  })
```

- [ ] **Step 3: `scripts/hg-top.mjs`.** In `menuCheck` replace the two last lines (`await page.keyboard.press('Escape')` and `await page.waitForTimeout(200)`) with:

```js
  await page.evaluate(() => history.back())
  await page.waitForTimeout(500)
  check(w, 'back closes the viewer menu and stays on the board', (await page.locator('.hg-viewer-menu').count()) === 0 && page.url().endsWith('/p/metta'), page.url())
  if (w === 1920) {
    // Review Focus 2: leaving the board with a layer open strands no entry.
    await page.locator('.hg-viewer').click()
    await page.waitForSelector('.hg-viewer-menu')
    await page.locator('.hg-viewer-menu a[href$="/stillingar"]').click()
    await page.waitForSelector('.hg-set')
    await page.evaluate(() => history.back())
    await page.waitForSelector('.hg-top .hg-count', { timeout: 30000 })
    await page.waitForTimeout(800)
    check(w, 'back from the settings page lands on a board with nothing open', page.url().endsWith('/p/metta') && (await page.locator('.hg-viewer-menu, .hg-panel-open').count()) === 0 && (await page.evaluate(() => history.state?.hgDepth ?? 0)) === 0, page.url())
  }
```

In `phone()`, where the new item sheet is opened and closed (the line `check(w, 'the new item sheet opens from the bottom bar', ...)` and the two `Escape` presses and the wait after it), replace the two `await page.keyboard.press('Escape')` lines with:

```js
  await page.evaluate(() => history.back())
  await page.waitForTimeout(500)
  check(w, 'back closes the new item sheet', (await page.locator('.hg-new-head').count()) === 0 && page.url().endsWith('/p/metta'), page.url())
```

- [ ] **Step 4: verify.** `npm run test`, `npm run build`, preview on 4182, `SITE=http://localhost:4182 npm run top:hg`: no FAIL, last line M + 15 (eleven widths gain the menu check, 1920 the settings check, the three phone widths the new item check). Nothing else needs checking by the implementer.

- [ ] **Step 5: commit.** `feat(vinnubord): back closes a dropdown and the new item sheet`.

---

### Task 7: The back button of the bar, the keyboard

**Files:**
- Modify: `src/vinnubord/components/BottomBar.tsx`, `src/vinnubord/components/barIcons.tsx`, `src/vinnubord/pages/BoardPage.tsx`, `src/vinnubord/vinnubord.css`, `scripts/hg-top.mjs`

**Interfaces:**
- Consumes: `useBackDepth`, `goBack`, `useKeyboardOpen` (Task 2).
- Produces: `BottomBar` props `canBack: boolean` and `onBack: () => void`; classes `hg-bot-back` and `hg-kb`.

- [ ] **Step 1: `barIcons.tsx`.** Add:

```tsx
export function BackIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M10 3L5 8l5 5" />
    </svg>
  )
}
```

- [ ] **Step 2: `BottomBar.tsx`.** Import `useRef` from `react` and `BackIcon` from `./barIcons`. Add to `Props`:

```tsx
  // Something is open (a layer, lib/back.ts): the middle button is back, not the plus.
  canBack: boolean
  onBack: () => void
```

Above the component add:

```tsx
// The plus takes no press this long after a back press, so the second tap of
// a double tap that closed the last layer does not open the new item sheet.
const NEW_GUARD_MS = 400
```

In the comment above the component replace `(a card, Hjá þér); the filter and new item sheets rise over it.` with `(a card, Hjá þér); the filter and new item sheets rise over it. While anything is open the middle button is back in place of the plus.` and rewrap so no line passes about 80 characters. Take `canBack` and `onBack` in the parameter list, add `const lastBack = useRef(0)` under `useTranslation`, and replace the `<span className="hg-bot-slot"> ... </span>` element with:

```tsx
      <span className="hg-bot-slot">
        {canBack ? (
          <button
            type="button"
            className="hg-bot-back"
            aria-label={t('vinnubord.panel.act.back')}
            onClick={() => {
              lastBack.current = performance.now()
              onBack()
            }}
          >
            <BackIcon />
          </button>
        ) : (
          <button
            type="button"
            className="hg-bot-new"
            aria-label={t('vinnubord.top.newItem')}
            onClick={() => {
              if (performance.now() - lastBack.current >= NEW_GUARD_MS) onNewItem()
            }}
          >
            <PlusIcon />
          </button>
        )}
      </span>
```

`vinnubord.panel.act.back` is "Til baka" in `is.json` and "Back" in `en.json`. No new key.

- [ ] **Step 3: `BoardPage.tsx`.** Change the import of Task 5 to `import { goBack, useBackDepth, useBackLayer } from '../hooks/backLayers'` and add `import { useKeyboardOpen } from '../hooks/useKeyboardOpen'`. Directly under the `useBackLayer(filtersOpen, ...)` line add:

```tsx
  // The middle button of the phone bottom bar is back while anything is open.
  const depth = useBackDepth()
  // The bottom bar is away while the keyboard of a phone is up (.hg-kb).
  const keyboard = useKeyboardOpen(phone)
```

Replace the root element's opening tag `<div className="relative flex min-h-0 flex-1 flex-col">` (the one of the board, not of the error screen) with:

```tsx
    <div className={`relative flex min-h-0 flex-1 flex-col${keyboard ? ' hg-kb' : ''}`}>
```

and give `<BottomBar` the two props `canBack={depth > 0}` and `onBack={goBack}`.

- [ ] **Step 4: `vinnubord.css`.** Replace the selector `.hg-bot-btn:focus-visible, .hg-bot-new:focus-visible {` with `.hg-bot-btn:focus-visible, .hg-bot-new:focus-visible, .hg-bot-back:focus-visible {`. After the rule `.hg-bot-new svg { stroke-width: 2.2; }` add:

```css
/* The back button takes the plus's place while anything is open: the same
   box, not the primary colour. */
.hg-bot-back {
  width: var(--hg-bot-new-w); height: var(--hg-bot-new-h); display: grid; place-items: center; cursor: pointer;
  border: 1px solid var(--hg-line); border-radius: var(--hg-radius-bot-new); background: var(--hg-surface-2); color: var(--hg-ink);
}
.hg-bot-back svg { stroke-width: 2.2; stroke-linejoin: round; }
/* While the keyboard of a phone is up (BoardPage sets hg-kb) the bar is away:
   a writing field sits on the keyboard, and no button of the bar is under the
   thumb to close the page by accident. The panel page then reaches the bottom. */
.hg-kb .hg-bot { display: none; }
.hg-kb .hg-panel-page { bottom: 0; }
```

- [ ] **Step 5: `scripts/hg-top.mjs`.** In `phone()`:
  - Directly after the check `'the panel is a page from the top edge'` add:

```js
  check(w, 'the middle of the bar is back while something is open', (await page.locator('.hg-bot-back').isVisible()) && (await page.locator('.hg-bot-new').count()) === 0)
```

  - Directly after the check `'the bottom bar closes the mine list'` add:

```js
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-back').click()
  await page.waitForTimeout(600)
  check(w, 'the back button closes the page and the plus is there again', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-bot-new').isVisible()))
  // Review Focus 4: the second tap of a double tap lands where the plus now is.
  await page.locator('.hg-bot-mine').click()
  await page.waitForTimeout(600)
  await page.locator('.hg-bot-slot').dblclick()
  await page.waitForTimeout(600)
  check(w, 'a double tap on back does not open a new item', (await page.locator('.hg-panel-open').count()) === 0 && (await page.locator('.hg-new-head').count()) === 0)
```

  - Directly before the line `// Back closes the top layer, one at a time, and never leaves the board.` (Task 5) add:

```js
  // The keyboard: a lower visual viewport at the same width. The bar hides and comes back.
  await page.setViewportSize({ width: w, height: 480 })
  await page.waitForTimeout(400)
  const hidden = !(await page.locator('.hg-bot').isVisible())
  await page.setViewportSize({ width: w, height: 844 })
  await page.waitForTimeout(400)
  check(w, 'the bottom bar hides while the keyboard is up and comes back', hidden && (await page.locator('.hg-bot').isVisible()))
```

- [ ] **Step 6: verify.** `npm run test`, `npm run build`, preview on 4182. `SITE=http://localhost:4182 npm run top:hg`: no FAIL, last line the count of Task 6 plus 12 (four checks at each of the three phone widths). `SITE=http://localhost:4182 npm run shots:hg phone` runs to the end; read `phone-5-panel.png` and `phone-14-mine.png` (the middle of the bar is the back arrow in a dark box) and `phone-1-load.png` (the middle is the light plus). Nothing else needs checking by the implementer.

- [ ] **Step 7: commit.** `feat(vinnubord): a back button in the middle of the phone bottom bar, the bar hides with the keyboard`.

---

### Task 8: Docs

**Files:**
- Modify: `CLAUDE.md`, `docs/superpowers/specs/2026-12-08-full-syn-og-til-baka-design.md` (the status line), `src/vinnubord/README.md`
- Create: `docs/progress/38-full-syn-og-til-baka.md`

- [ ] **Step 1: `CLAUDE.md`, Current state.** After the bullet that begins `- Haus og neðri stika (2026-12):` add:

```markdown
- Full sýn og til baka (2026-12): on a phone a panel is a page and back closes what is open, no migration. Below 768 px `PanelShell` is a fixed page from the top edge of the screen down to the bottom bar (`.hg-panel-page`), with no handle, no drag and no half stop. What is open lies in layers (`lib/back.ts`, `hooks/backLayers.ts`), each with one entry in the browser's history: the Android back button, the browser's, Esc and the back button in the middle of the phone bottom bar (`.hg-bot-back`, in the plus's place while anything is open) close the top one. An item opened from Hjá þér, its reader or a module lies over it, and back lands there again. The bottom bar hides while the keyboard is up. `npm run top:hg` checks the page, the layers and the history depth. See `docs/progress/38-full-syn-og-til-baka.md`.
```

and add `and \`docs/progress/38-full-syn-og-til-baka.md\`` to the end of the sentence that lists the progress docs (it ends with `37-haus-og-nedri-stika.md`; move the `and`).

- [ ] **Step 2: `CLAUDE.md`, Folder structure.** In the `lib/` comment replace `panel, sheet, history` with `panel, back (the layers of what is open and the history rule), keyboard (the keyboard threshold), history`. In the `hooks/` comment add at its end: `backLayers (the store of open layers and their history entries: useBackLayer, useBackDepth, goBack), useKeyboardOpen (the on screen keyboard, from the visual viewport)`.

- [ ] **Step 3: `CLAUDE.md`, Design System.** In the long first paragraph:
  - In the token group list replace `Side panel and bottom sheet` with `Side panel and phone page`.
  - Replace the sentence part `` and `--hg-sheet-offset` is not a token on `:root` but an inline unitless px number that `PanelShell` writes on the phone sheet`` with `` and `--hg-page-bg` is the opaque surface of the phone panel page``.
  - Replace `` `.hg-sheet-handle`, `.hg-sheet-close` and `.hg-panel-dragging` (the phone panel sheet; the separator role sits on the grip `i`, so the close button is not a presentational child)`` with `` `.hg-panel-page` (the phone panel: a fixed page from the top edge down to the bottom bar, opaque, over the top bar) and `.hg-layer` (a panel kept mounted under an item opened from it, `display: contents`, `hidden` while covered)``.
  - Replace `` (Til baka, name, tools; also a drag surface of the phone sheet like the panel head)`` with `` (Til baka, name, tools)``.
  - Replace `` (`min(--hg-panel-w-reader, 100vw minus the insets)`, only on `.hg-panel-side`, so the phone sheet keeps its width)`` with `` (`min(--hg-panel-w-reader, 100vw minus the insets)`, only on `.hg-panel-side`, so the phone page keeps its width)``.

  In the paragraph that begins `Top bar (2026-12-08, Haus og neðri stika;` replace the three sentences from `On phones the panel sheet (a card, a box, a module, Hjá þér) ends above the bottom bar as well:` through `On a phone the bar's Listi and Leita close an open sheet first.` with:

```markdown
On phones the panel (a card, a box, a module, Hjá þér) is a page that ends above the bottom bar: `.hg-panel-page` sits at `top: 0` and `bottom: var(--hg-bot-total)` (the bar with its safe area, resolved on `:root`) and sets `--hg-safe-bottom` to 0 inside, and the bar (`z-index: var(--hg-bot-z)`, 35) lies above the panel (30). The filter and new item sheets (`--hg-new-z`) still rise over the bar. On a phone the bar's Listi and Leita close an open page first, and Hjá þér closes an item that lies over the mine list. The middle of the bar is the plus (`.hg-bot-new`) while nothing is open and the back button (`.hg-bot-back`, the same box, not the primary colour) while anything is; the plus takes no press for 400 ms after a back press. While the keyboard is up `BoardPage` sets `.hg-kb` on its root, which hides the bar and lets the page reach the bottom edge.
```

- [ ] **Step 4: `CLAUDE.md`, Key Patterns.**
  - In **Touch devices** replace everything from `Below 768 px (\`useIsMobile\`) the item panel is a bottom sheet:` to the end of the paragraph with:

```markdown
Below 768 px (`useIsMobile`) the panel is a page: `PanelShell` renders `.hg-panel-page`, fixed from the top edge of the screen down to the bottom bar, over the top bar, with the fade and slide of the side panel. Nothing is dragged and there is no close button on it: the back button of the bottom bar, the phone's own back and Esc close it. While the keyboard is up (`useKeyboardOpen`, read from the visual viewport against the tallest it has been at that width, `lib/keyboard.ts`) the bottom bar is hidden and the page reaches the bottom edge, so a writing field sits on the keyboard.
```

  - Add a new pattern after **Touch devices**:

```markdown
- **Back closes the top layer.** What is open lies in layers, bottom to top (`RANK` in `lib/back.ts`): the list (below 1024 px only), the base panel (Hjá þér, a module or a box), the reader of Hjá þér, the item panel, its reader, the filter sheet, the new item sheet, a dropdown. A component registers a layer while it is open with `useBackLayer(open, rank, close)` (`hooks/backLayers.ts`); `BoardPage` registers the panel layers, `useDismiss` every dropdown and `NewItemSheet` itself. The store keeps the browser's history as deep as the layers: one entry per layer on the same URL, the depth written on the entry as `hgDepth` beside React Router's own fields. A layer that opens pushes its entry in the microtask after the commit; a layer closed on screen makes the store go back as many entries; a popstate onto a shallower entry closes the layers above it (`closesOnPop`). The store never pushes in the wake of a user's back: Chrome skips an entry a page adds without a touch, so a layer that opens then (the item of a new item sheet closed by back) gets its entry at the next `pointerup` or `keydown` (`touched`). An entry with no layer (after a reload, a forward press, a return from the settings page) is stepped off. Every `close` given to a layer only sets state to closed, never a toggle, because a quick second back can call it twice. Esc in `PanelShell`, the back button of the bottom bar and the history all end in the same `goBack`. Filters are not layers: back never clears the search, the pills or the picks, and the list on a wide screen is closed by Esc as before, not by back. A new thing that opens over the board registers a layer, or back leaves the app while it is open.
```

  - In **The list reads the same card model as the board** replace `` (`freeRect` in `lib/geometry.ts`: the list on the left, the panel on the right and, on a phone, the half sheet below, so `h * (1 - SHEET_HALF)` is reserved at the bottom and the card is centred in the upper 45% of the board; zoom never drops under 0.8)`` with `` (`freeRect` in `lib/geometry.ts`: the list on the left and the side panel on the right; on a phone the panel page covers the board, so nothing is left out for it; zoom never drops under 0.8)``. Replace `below 1024 px the state is in memory, starts closed and a row pick closes it.` with `below 1024 px the state is in memory and starts closed; on a tablet (768 to 1023 px) a row pick closes it, on a phone it stays open under the panel page, so back from the card lands on the list with its scroll.`
  - In **The reader is one id in BoardPage, for a file or an action** replace `` and makes Esc close the action reader first, then the file reader, then the panel`` with `` and is a layer of its own, so Esc and back close the reader first, then the panel``.
  - In **"Hjá þér núna" is the fourth panel content** replace `picking a card, a module or a box closes the list.` with `a card or a module pressed on the board closes the list, while a card line of the list (or "Opna spjaldið" in its reader) opens the item over it: the list and its reader stay mounted under the item (\`.hg-layer\`) and show again when the item closes.`

- [ ] **Step 5: the spec.** Replace the line `Staða: drög, bíður samþykkis Heimis.` with `Staða: samþykkt af Heimi 2026-12-08, byggt (sjá docs/progress/38-full-syn-og-til-baka.md). Plan: \`docs/superpowers/plans/2026-12-08-full-syn-og-til-baka.md\`.`

- [ ] **Step 6: `src/vinnubord/README.md`.** It names a bottom sheet for items and modules, a "bottom sheet that opens full and drags by transform" and a half sheet. Rewrite those three places to say: on a phone the panel is a page from the top edge down to the bottom bar, nothing is dragged, and back closes what is open (`lib/back.ts`).

- [ ] **Step 7: `docs/progress/38-full-syn-og-til-baka.md`.** In the form of `docs/progress/37-haus-og-nedri-stika.md`: the plan, spec and card line (cards `50bc49be` and `627c6f1d`, no migration), What was built (one bullet per task with its commit), Rulings (every choice the build made that this plan did not, numbered), Walk (the last line of `top:hg` and what the pictures show), and this section verbatim:

```markdown
## For Heimir to try

Scripts press back with `history.back()`, which does not meet Chrome's rule about entries added without a touch. Only a real phone does.

1. Android, the installed app: open Hjá þér, open a line, press "Opna spjaldið", open an action on the card. Back four times closes the action, the card, the line and Hjá þér, one each. The fifth back leaves the app.
2. Android: open the list, pick a card, back. You are on the list again, where you had scrolled to.
3. Android: write in the chat of a card. The bottom bar is gone while the keyboard is up, and comes back with the first back.
4. iPhone: the same walk as in 1 with the button in the middle of the bottom bar. A swipe from the left edge does the same.
5. A computer: open a card from Hjá þér. Esc closes the card and Hjá þér shows again. The browser's back button does the same.
```

- [ ] **Step 8: verify.** `npm run build` is green. `grep -n "bottom sheet\|half sheet\|hg-sheet-handle\|hg-sheet-offset\|SHEET_HALF" CLAUDE.md src/vinnubord/README.md` prints only lines about the filter sheet and the new item sheet. Nothing else needs checking by the implementer.

- [ ] **Step 9: commit.** `docs(vinnubord): full view panels on phones and back`.

---

## Merge

After the Fable review of the whole branch is clean, and its fix rounds reviewed: `git fetch origin`, rebase on `origin/main` if it moved, `npm run test`, `npm run build`, `top:hg` on a fresh preview with no FAIL, `git push origin HEAD:main`, `git pull --ff-only` in the main checkout, remove the worktree and the branch. After Vercel has deployed: `SITE=https://huginn.pro npm run top:hg`.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan lives on the card `50bc49be` ("Huginn: spjöld á síma í fullri sýn með Loka neðst"); the plan row id is in the prompt that started the session. The card `627c6f1d` ("Huginn: back takkinn á Android lokar forritinu") is built by the same plan and has no plan row of its own.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge and the check on huginn.pro: `file add 50bc49be docs/progress/38-full-syn-og-til-baka.md --project metta --repo-path docs/progress/38-full-syn-og-til-baka.md --note "Full sýn og til baka: hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then one action on Heimir, because only a real phone meets Chrome's rule about history entries:

```bash
node cli/huginn.mjs action add 50bc49be --project metta --owner H --kind check --title "Prófa back og fulla sýn á símanum" --body "Opnaðu Huginn appið á Android símanum. 1) Opnaðu Hjá þér, opnaðu línu, ýttu á Opna spjaldið og opnaðu handtak á spjaldinu. Back á að loka einu í einu: handtakinu, spjaldinu, línunni og Hjá þér. Fimmta back fer út úr appinu. 2) Opnaðu listann, veldu spjald og ýttu á back: þú átt að lenda aftur á listanum þar sem þú varst. 3) Skrifaðu í spjall á spjaldi: neðri stikan á að hverfa á meðan lyklaborðið er uppi. 4) Örin í miðri neðri stikunni á að gera það sama og back. Ef eitthvað af þessu bregst, skrifaðu hvað í spjallið á þessu handtaki." --advice "Scriptin geta ekki prófað back takkann sjálfan, aðeins síminn. Ef back fer enn út úr appinu með eitthvað opið lagar Claude það á þessu spjaldi."
```

- Then `plan set <plan id> --project metta --status done`. The card then waits on Heimir through the action.
- Then the other card: `comment add 627c6f1d --project metta --body "Byggt með planinu á spjaldinu Huginn: spjöld á síma í fullri sýn með Loka neðst. Prófunin er handtak þar."` and `item close 627c6f1d --project metta`.
- Last: `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.
