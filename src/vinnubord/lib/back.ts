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
// a touch since the user's last back or forward (canPush): Chrome skips an
// entry a page adds without one, so a layer that opens in the wake of a back
// gets its entry at the next touch. Going back needs no touch.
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
