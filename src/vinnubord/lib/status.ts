import type { BoardToday } from './mine'
import { snoozeDay } from './snooze'
import type { Item, ItemStatus, Participant, PlanStatus } from './types'

// Plain status names (ruling R5, hard coded Icelandic). itemStatusLabel below is
// the viewer relative label; these are for selects, history lines and prompts.
export const STATUS_NAMES: Record<ItemStatus, string> = {
  new: 'Nýtt',
  waiting: 'Bíður',
  ready: 'Tilbúið til byggingar',
  building: 'Í byggingu',
  parked: 'Í bið',
  done: 'Lokið',
  dropped: 'Hætt við',
}

export const PLAN_STATUS_NAMES: Record<PlanStatus, string> = {
  todo: 'Ekki byrjað',
  building: 'Í byggingu',
  done: 'Lokið',
}

export type Tone = 'gold' | 'coral' | 'lilac' | 'teal' | 'stone'

// The five tones, in the order the settings color picker shows them.
export const TONES: readonly Tone[] = ['gold', 'lilac', 'coral', 'teal', 'stone']

export function isTone(value: string): value is Tone {
  return (TONES as readonly string[]).includes(value)
}

function isServiceUser(userId: string | null, participants: Participant[]): boolean {
  if (!userId) return false
  return participants.some((p) => p.user_id === userId && p.is_service)
}

// An open parked or snoozed item is stone (spec 6: Í bið hides everything on
// the card), same order as countBucket. A card snoozed with a name waits on
// someone outside Huginn: it is lilac and counts with the others, on nobody's
// list. Any other open item is coral when the
// viewer has a line on it now (day.mine), whatever its status or waiting_on,
// so the card color agrees with the mine pill. An open card whose owner has asked
// in every action they could act on reads as waiting on Claude (day.asked,
// lib/mine.ts), after stone and coral. The viewer is already in day,
// so _viewerId is kept only for the shared call shape with itemStatusLabel.
export function itemTone(item: Item, _viewerId: string, participants: Participant[], day: BoardToday): Tone {
  if (isOpen(item) && item.status === 'parked') return 'stone'
  const snooze = isOpen(item) ? day.snoozed.get(item.id) : undefined
  if (snooze) return snooze.waitsFor ? 'lilac' : 'stone'
  if (isOpen(item) && day.mine.has(item.id)) return 'coral'
  if (isOpen(item) && day.asked.has(item.id)) return 'gold'
  switch (item.status) {
    case 'new':
      return 'gold'
    case 'waiting':
      if (isServiceUser(item.waiting_on, participants)) return 'gold'
      return 'lilac'
    case 'ready':
    case 'building':
      return 'teal'
    default:
      return 'stone'
  }
}

// Status labels are hard coded Icelandic (ruling R5), not routed through i18n.
// A waiting item with nobody to wait on reads 'Bíður ákvörðunar', the same
// heading the CLI prints in cli/lib/format.mjs. An open snoozed item reads
// the day it comes back. An open card whose owner has asked in every action they
// could act on reads as waiting on Claude (day.asked, lib/mine.ts), after stone
// and coral. A card snoozed with a name reads who it waits on and when to look
// again: someone outside Huginn, on nobody's list.
export function itemStatusLabel(item: Item, viewerId: string, participants: Participant[], day: BoardToday): string {
  const snooze = isOpen(item) ? day.snoozed.get(item.id) : undefined
  if (snooze) return snooze.waitsFor ? `Bíður: ${snooze.waitsFor}, gá aftur ${snoozeDay(snooze.until)}` : `Frestað til ${snoozeDay(snooze.until)}`
  if (isOpen(item) && day.asked.has(item.id) && !day.mine.has(item.id)) return 'Bíður Claude, spurt í handtaki'
  switch (item.status) {
    case 'new': {
      const creator = participants.find((p) => p.user_id === item.created_by)
      return `Nýtt frá ${creator ? creator.short : '?'}`
    }
    case 'waiting': {
      if (item.waiting_on === null) return 'Bíður ákvörðunar'
      if (item.waiting_on === viewerId) return 'Bíður þín'
      if (isServiceUser(item.waiting_on, participants)) return 'Svarað, bíður Claude'
      const who = participants.find((p) => p.user_id === item.waiting_on)
      return `Bíður ${who ? who.display_name : '?'}`
    }
    case 'ready':
      return 'Tilbúið til byggingar'
    case 'building':
      return 'Í byggingu'
    case 'parked':
      return 'Í bið'
    case 'done':
      return 'Lokið'
    case 'dropped':
      return 'Hætt við'
  }
}

// A closed item stays on the board CLOSED_LINGER_DAYS days after closed_at,
// faded (spec 4.6); isOpen is the old isOnBoard, for everything that means
// open work.
export const CLOSED_LINGER_DAYS = 3

export function isOpen(item: Pick<Item, 'status'>): boolean {
  return item.status !== 'done' && item.status !== 'dropped'
}

// A closed item without closed_at, or with one that does not parse, is off.
export function isOnBoard(item: Pick<Item, 'status' | 'closed_at'>, now = Date.now()): boolean {
  if (isOpen(item)) return true
  if (!item.closed_at) return false
  const closed = Date.parse(item.closed_at)
  if (Number.isNaN(closed)) return false
  return now - closed <= CLOSED_LINGER_DAYS * 86_400_000
}

export type Counts = { new: number; mine: number; others: number; build: number; parked: number; unread: number }

// The counter bucket of one item, null when it is closed (a lingering closed
// card counts in no pill). Buckets are exclusive. A parked or snoozed open
// item counts as parked first (same order as itemTone); after that anything
// open that is the viewer's now (day.mine, lib/mine.ts) counts only as mine.
// A card snoozed with a name waits on someone outside Huginn and counts with the
// others, on nobody's list.
export function countBucket(item: Item, day: BoardToday): keyof Counts | null {
  if (!isOpen(item)) return null
  if (item.status === 'parked') return 'parked'
  const snooze = day.snoozed.get(item.id)
  if (snooze) return snooze.waitsFor ? 'others' : 'parked'
  if (day.mine.has(item.id)) return 'mine'
  switch (item.status) {
    case 'new':
      return 'new'
    case 'waiting':
      return 'others'
    case 'ready':
    case 'building':
      return 'build'
    default:
      return null
  }
}

// Tone of each counter pill. The tone filter matches an item by this tone of
// its bucket (not by itemTone), so a pill filters exactly what it counts.
export const BUCKET_TONE: Record<keyof Counts, Tone> = {
  new: 'gold',
  mine: 'coral',
  others: 'lilac',
  build: 'teal',
  parked: 'stone',
  unread: 'gold',
}

// "unread" is counted beside the exclusive buckets: an item can be mine and unread.
export function countsFor(items: Item[], day: BoardToday, unreadIds: Set<string>): Counts {
  const c: Counts = { new: 0, mine: 0, others: 0, build: 0, parked: 0, unread: 0 }
  for (const item of items) {
    const bucket = countBucket(item, day)
    if (bucket) c[bucket]++
    if (isOnBoard(item) && unreadIds.has(item.id)) c.unread++
  }
  return c
}

// How the wire of an item behaves: pulse (three sparks at a time) when it is
// new or waits on someone, calm (a rare single spark) when it is in build,
// parked (dashed, no sparks) when it is closed or its tone is stone (on hold
// or snoozed).
export type WireMode = 'pulse' | 'calm' | 'parked'

export function wireMode(item: Item, tone: Tone): WireMode {
  if (!isOpen(item) || tone === 'stone') return 'parked'
  return tone === 'gold' || tone === 'coral' || tone === 'lilac' ? 'pulse' : 'calm'
}
