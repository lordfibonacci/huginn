// How the web shows the list "Hjá þér núna", on top of mineNow (lib/mine.ts):
// the filter, the sort, the counts, the stored choices and the returned wait.
// The CLI has no copy of this file.
import type { Item } from './types'
import type { MineLine } from './mine'
import { isSnoozed, snoozeDay } from './snooze'

export type MineFilter = 'all' | 'actions' | 'cards'
export const MINE_FILTERS: readonly MineFilter[] = ['all', 'actions', 'cards']
export type MineSort = 'oldest' | 'newest'
export const MINE_SORTS: readonly MineSort[] = ['oldest', 'newest']
// open: whether the group "Bíður þín" is unfolded.
export type MinePrefs = { filter: MineFilter; sort: MineSort; open: boolean }
export const DEFAULT_MINE_PREFS: MinePrefs = { filter: 'all', sort: 'oldest', open: true }

export function mineKey(projectId: string): string {
  return `hg.mine.${projectId}`
}

// Anything that is not the stored json falls back to the defaults, field by field.
export function parseMinePrefs(raw: string | null): MinePrefs {
  const prefs = { ...DEFAULT_MINE_PREFS }
  if (raw === null) return prefs
  try {
    const v = JSON.parse(raw) as { filter?: unknown; sort?: unknown; open?: unknown } | null
    if (v && typeof v === 'object') {
      if (MINE_FILTERS.includes(v.filter as MineFilter)) prefs.filter = v.filter as MineFilter
      if (MINE_SORTS.includes(v.sort as MineSort)) prefs.sort = v.sort as MineSort
      if (typeof v.open === 'boolean') prefs.open = v.open
    }
  } catch {
    // not json, keep the defaults
  }
  return prefs
}

export function serializeMinePrefs(p: MinePrefs): string {
  return JSON.stringify(p)
}

// What each filter button counts: actions are action, ask and question lines, cards are card lines.
export function mineCounts(lines: MineLine[]): Record<MineFilter, number> {
  const cards = lines.filter((l) => l.kind === 'item').length
  return { all: lines.length, actions: lines.length - cards, cards }
}

const answered = (l: MineLine) => l.kind === 'action' && l.reply !== null

// Newest stamp first, a line without a stamp last. Ties return 0 and so keep
// the order mineNow gave them (by id): Array.prototype.sort is stable.
function byNewest(a: MineLine, b: MineLine): number {
  if (a.at === b.at) return 0
  if (a.at === null) return 1
  if (b.at === null) return -1
  return a.at < b.at ? 1 : -1
}

// Answered actions stay first in both sorts, in the order mineNow gave them
// (the newest answer first). Only the rest turns.
export function mineShown(lines: MineLine[], filter: MineFilter, sort: MineSort): MineLine[] {
  const kept = filter === 'all' ? [...lines] : lines.filter((l) => (l.kind === 'item') === (filter === 'cards'))
  if (sort === 'oldest') return kept
  return [...kept.filter(answered), ...kept.filter((l) => !answered(l)).sort(byNewest)]
}

// A card that is back from a wait on someone outside Huginn: the name, and the
// day as snoozeDay writes it without its closing period. Null for every other card.
export function waitedOn(item: Pick<Item, 'snoozed_until' | 'waits_for'>, today: string): { who: string; day: string } | null {
  const who = (item.waits_for ?? '').trim()
  if (who === '' || item.snoozed_until === null || isSnoozed(item.snoozed_until, today)) return null
  const day = snoozeDay(item.snoozed_until)
  return { who, day: day.endsWith('.') ? day.slice(0, -1) : day }
}
