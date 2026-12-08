import type { LocalRow } from './localWrites'

const listeners = new Set<(rows: LocalRow[]) => void>()

export function announce(rows: LocalRow[]): void {
  if (rows.length === 0) return
  for (const l of [...listeners]) l(rows)
}

export function onWrite(listener: (rows: LocalRow[]) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
