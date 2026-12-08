# Óskir J4: the earlier waits and the whole history of a card. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A card's panel reads every event of that card when it opens, the Staða tab lists the earlier waits on someone outside Huginn under the two snooze buttons as "Fyrri bið", and the Saga tab shows the whole history of the card instead of what happens to be among the board's newest 500 events.

**Architecture:** Nothing is stored. A new function at the end of `api.ts` pages through `hg_events` by `item_id`; a new hook in `ItemPanel` calls it once per opened panel and merges the rows by id with the board's own events, which bring everything new with each realtime refetch. A pure function reads the earlier outside waits out of the `item.snoozed` and `item.woken` events of that merged list. The Staða tab draws them in a section of its own right under the snooze section, and the Saga tab reads the merged list.

**Tech Stack:** TypeScript, React, vitest, Supabase (one select), the `--hg-*` tokens in `src/vinnubord/vinnubord.css`, i18n through `en.json` and `npm run translate`.

**Spec:** `docs/superpowers/specs/2026-12-08-oskir-eftir-profun-design.md`, section 5.9 only. Huginn card `03a9bf9a` on the board `metta`. Plan J4 of six. **J4 can be built at any time, also beside the other J plans.** It needs nothing from them and they need nothing from it. All J plans add keys to `en.json` and `is.json`, and J4 adds lines at the very end of `src/vinnubord/lib/api.ts`: these are additions, and a rebase merges them.

## Global Constraints

- No migration, no trigger, no CLI change. The database is only read: one paged select on `hg_events` by `item_id`. The mirror and `pull` do not show the history (a non goal of the spec).
- J4 does not change `src/vinnubord/hooks/useBoardData.ts`, `src/vinnubord/components/panel/ActionReader.tsx`, `ActionThread.tsx`, `src/vinnubord/lib/paging.ts`, `boardWindow.ts` or anything under `cli/`. In `src/vinnubord/lib/api.ts` no existing line changes, the imports included: the one new function goes after the last line of the file (`fetchAll`, `fail`, `supabase` and the type `Event` are already imported there). Other J plans edit the middle of that file at the same time.
- The card's events are read when the panel opens (`BoardPage` keys `ItemPanel` by item id) and on "Reyna aftur", never on a realtime refetch of the board. New events reach the tabs through the board's own list, merged by id.
- While the card's read runs, and after one that failed, the tabs show what the board has. The Staða tab never shows an error for it. The Saga tab shows the one line of Task 2 after a failure.
- A parked or closed card has no "Fyrri bið" on the Staða tab (`ItemSnooze` returns nothing for it today, and that stays). Its history is on the Saga tab.
- The days of a wait are UTC days like every snooze day (`dayOf` in `lib/snooze.ts`). No rule reads the clock: today is passed in (`day.today`).
- Icelandic strings in this plan are verbatim. New UI strings: add the key to `en.json`, run `npm run translate`, set the Icelandic value in `is.json` to the one given here, commit both. `.is.cache.json` is gitignored: the worktree gets a copy of the main checkout's file before the translate run, or every hand written value on the board is retranslated.
- CSS: every new value is a `--hg-*` token in the token block named in the task, rules read only tokens. No coloured left rail and no tinted bordered box anywhere.
- No em dashes and no hyphen dashes as punctuation. Commit prefix and scope as in `CLAUDE.md`, with a `Co-Authored-By:` trailer.
- Build in a worktree: `git worktree add .superpowers/wt/oskir-j4 -b oskir-j4` from the main checkout, `npm install` there, copy `.env` and `src/shared/i18n/locales/.is.cache.json` from the main checkout. Never switch the branch of the main checkout.
- Implementer budget per dispatch: at about 60 tool calls or 150k context, commit what is green and report DONE_WITH_CONCERNS with what is left.

## Size and profile

| Task | Files | Size |
| --- | --- | --- |
| 1. The rules: merge and earlier waits | `src/vinnubord/lib/history.ts`, `history.test.ts`, `waits.ts` (new), `waits.test.ts` (new) | M |
| 2. The card's own events and the Saga tab | `src/vinnubord/lib/api.ts`, `src/vinnubord/hooks/useItemEvents.ts` (new), `src/vinnubord/components/ItemPanel.tsx`, `src/vinnubord/components/panel/HistoryTab.tsx`, `en.json`, `is.json` | L |
| 3. "Fyrri bið" on the Staða tab | `src/vinnubord/components/panel/PastWaits.tsx` (new), `ItemSnooze.tsx`, `StatusTab.tsx`, `src/vinnubord/components/ItemPanel.tsx`, `src/vinnubord/vinnubord.css` | M |
| 4. The walk and docs | `CLAUDE.md`, `docs/progress/NN-oskir-j4.md` (new) | S |

Task 2 is L by file count (six, two of them the locale pair) and is not split: it is one read path, from the query to the tab that shows it, and half of it shows nothing a reviewer could judge. It carries all five strings of the plan, so the locale files and the translate run are touched once.

Full profile (fourteen files, and a panel every card opens): a review after each task, a Fable review of the whole branch, a review of every fix round. Tasks 1 to 3 on Sonnet (the code, the markup, the CSS and the strings are in the plan), Task 4 on Opus (it walks the preview and writes SQL against one card of the live database). Reviews of Tasks 1 to 4 on Opus.

## Review Focus

1. The item row can be ahead of the events (plan J2 shows an own write at once, and realtime can bring the item before its event): a new name on the card must not hide an earlier wait from the list for a moment. Test: `waits.test.ts` "a new name on the card does not hide an ended wait".
2. The card's read fails: the Staða tab shows what the board has and no error, the Saga tab says the history is partial and offers "Reyna aftur". Test: `history.test.ts` "with no own events the board's events of the card stand", and walk step 11.
3. A new event on the open card must show without a second read of the card's events. Test: `history.test.ts` "an event only the board holds is kept", and walk step 2 (one request).
4. A wait set and taken up on the same day (a wrong name, fixed at once) reads as one day, never "8. des. til 8. des.". Test: `waits.test.ts` "a wait that began and ended on one day has no second day".
5. A day written by SQL that lies before the start of the wait (the walk writes one) never gives a wait that ends before it began. Test: `waits.test.ts` "a day before the start never ends a wait before it began".

---

### Task 1: The rules: merge and earlier waits

**Files:**
- Modify: `src/vinnubord/lib/history.ts`, `src/vinnubord/lib/history.test.ts`
- Create: `src/vinnubord/lib/waits.ts`, `src/vinnubord/lib/waits.test.ts`

**Interfaces:**
- Produces: `mergeItemEvents(own: Event[], board: Event[], itemId: string): Event[]` from `history.ts`; `PAST_WAITS_SHOWN = 3`, `type PastWait = { id: string; who: string; reason: string | null; from: string; to: string }`, `pastWaits(events: Event[], item: Pick<Item, 'id' | 'waits_for'>, today: string): PastWait[]` (newest first) and `waitDays(wait: Pick<PastWait, 'from' | 'to'>, today: string): { from: string; to: string | null }` from `waits.ts`.

What the events carry (migration 0020, `hg_log_event`): a change of `hg_items.snoozed_until` logs `item.snoozed` with `data` `{ until: 'YYYY-MM-DD', reason?, waits_for? }` when the new value is a day, and `item.woken` with `{}` when it is null. A change of status or `waiting_on`, a new open action, a new question or a plan entering building or done clears the snooze and so logs `item.woken`. `snoozed_until` is never cleared when its day passes, so a wait that ran to its day has no event on that day.

- [ ] **Step 1: Write the failing tests.**

  `history.test.ts`: add `mergeItemEvents` to the import from `./history` and this block at the end (it uses the file's own `ev` factory):

```ts
describe('mergeItemEvents', () => {
  const created = ev('c', '2026-11-01T10:00:00Z', 'item.created')
  const snoozed = ev('a', '2026-12-01T10:00:00Z', 'item.snoozed')
  const woken = ev('b', '2026-12-01T10:00:00Z', 'item.woken')
  const untimed = ev('n', null, 'x')
  const other = ev('o', '2026-12-02T10:00:00Z', 'item.created', {}, 'other')

  it('is one list of the card, without doubles, by time and then id, missing times first', () => {
    expect(mergeItemEvents([created, snoozed], [snoozed, woken, other, untimed], 'i1').map((e) => e.id)).toEqual(['n', 'c', 'a', 'b'])
  })

  it('an event only the board holds is kept', () => {
    expect(mergeItemEvents([created], [woken], 'i1').map((e) => e.id)).toEqual(['c', 'b'])
  })

  it("with no own events the board's events of the card stand", () => {
    expect(mergeItemEvents([], [woken, other], 'i1').map((e) => e.id)).toEqual(['b'])
  })

  it("the board's copy of an event wins", () => {
    const newer = { ...snoozed, data: { until: '2026-12-09' } }
    expect(mergeItemEvents([snoozed], [newer], 'i1')[0]).toBe(newer)
  })
})
```

  `waits.test.ts`, the whole file:

```ts
import { describe, expect, it } from 'vitest'
import type { Event } from './types'
import { pastWaits, waitDays } from './waits'

const ITEM = 'i1'
const TODAY = '2026-12-20'
const K = 'Karen hjá Brynju'
const J = 'Jón hjá RV'

function ev(id: string, at: string | null, kind: string, data: Record<string, unknown> = {}, itemId = ITEM): Event {
  return { id, created_at: at, project_id: 'p', item_id: itemId, module_id: null, actor: 'u1', kind, data }
}
// An item.snoozed event: the day, and the name and the reason when there are any.
function S(id: string, at: string | null, until: string, who: string | null = null, reason: string | null = null): Event {
  return ev(id, at, 'item.snoozed', { until, ...(who ? { waits_for: who } : {}), ...(reason ? { reason } : {}) })
}
const W = (id: string, at: string) => ev(id, at, 'item.woken')
const card = (waits_for: string | null = null) => ({ id: ITEM, waits_for })
const span = (events: Event[], waitsFor: string | null = null, today = TODAY) =>
  pastWaits(events, card(waitsFor), today).map((w) => [w.who, w.from, w.to])

describe('pastWaits: when a wait ended', () => {
  it('a wait that ran to its day ended on that day', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), W('e2', '2026-12-06T09:00:00Z')]
    expect(pastWaits(events, card(), TODAY)).toEqual([{ id: 'e1', who: K, reason: 'Tilboð sent', from: '2026-11-27', to: '2026-12-04' }])
  })

  it('a wait taken up before its day ended on the day it was taken up', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T09:00:00Z')])).toEqual([[K, '2026-11-27', '2026-12-01']])
  })

  it('a plain snooze before the day ends the wait and is no wait itself', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-12-02T09:00:00Z', '2026-12-30')])).toEqual([[K, '2026-11-27', '2026-12-02']])
  })

  it('a wait with no later event ended on its day, and never later than today', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K)])).toEqual([[K, '2026-11-27', '2026-12-04']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2027-01-15', K)])).toEqual([[K, '2026-11-27', '2026-12-20']])
  })

  it('a day before the start never ends a wait before it began', () => {
    expect(span([S('e1', '2026-12-08T10:00:00Z', '2026-12-01', K), W('e2', '2026-12-09T10:00:00Z')])).toEqual([[K, '2026-12-08', '2026-12-08']])
  })
})

describe('pastWaits: the wait the card still carries', () => {
  it('a running wait is not in the list', () => {
    expect(span([S('e1', '2026-12-10T10:00:00Z', '2026-12-28', K)], K)).toEqual([])
  })

  it('a card that is back still carries its wait', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K)], K)).toEqual([])
  })

  it('the wait joins the list when the card lets go of the name', () => {
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-20T08:00:00Z')])).toEqual([[K, '2026-11-27', '2026-12-04']])
  })

  it('earlier waits stay listed beside a running one', () => {
    const events = [S('e1', '2026-11-20T10:00:00Z', '2026-11-30', J), W('e2', '2026-11-25T10:00:00Z'), S('e3', '2026-12-10T10:00:00Z', '2026-12-28', K)]
    expect(span(events, K)).toEqual([[J, '2026-11-20', '2026-11-25']])
  })

  it('a new name on the card does not hide an ended wait', () => {
    // The item row is ahead of the events: the new item.snoozed has not arrived yet.
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', J), W('e2', '2026-12-01T10:00:00Z')], K)).toEqual([[J, '2026-11-27', '2026-12-01']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', J)], K)).toEqual([[J, '2026-11-27', '2026-12-04']])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T10:00:00Z')], K)).toEqual([[K, '2026-11-27', '2026-12-01']])
  })
})

describe('pastWaits: one wait or two', () => {
  it('the same name again before the earlier wait ended is one wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), S('e2', '2026-12-02T10:00:00Z', '2026-12-11', K), W('e3', '2026-12-15T10:00:00Z')]
    expect(pastWaits(events, card(), TODAY)).toEqual([{ id: 'e1', who: K, reason: 'Tilboð sent', from: '2026-11-27', to: '2026-12-11' }])
  })

  it('the later reason of one wait wins', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K, 'Tilboð sent'), S('e2', '2026-12-02T10:00:00Z', '2026-12-11', K, 'Ítrekað'), W('e3', '2026-12-15T10:00:00Z')]
    expect(pastWaits(events, card(), TODAY)[0].reason).toBe('Ítrekað')
  })

  it('the same name on the day of the earlier wait is a new wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-12-04T08:00:00Z', '2026-12-11', K), W('e3', '2026-12-15T10:00:00Z')]
    expect(span(events)).toEqual([[K, '2026-12-04', '2026-12-11'], [K, '2026-11-27', '2026-12-04']])
  })

  it('the same name after the card was taken up is a new wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-11-28T10:00:00Z'), S('e3', '2026-11-29T08:00:00Z', '2026-12-06', K), W('e4', '2026-12-10T10:00:00Z')]
    expect(span(events)).toEqual([[K, '2026-11-29', '2026-12-06'], [K, '2026-11-27', '2026-11-28']])
  })

  it('another name is a new wait and ends the earlier one', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), S('e2', '2026-11-30T08:00:00Z', '2026-12-10', J), W('e3', '2026-12-12T10:00:00Z')]
    expect(span(events)).toEqual([[J, '2026-11-30', '2026-12-10'], [K, '2026-11-27', '2026-11-30']])
  })
})

describe('pastWaits: what it reads', () => {
  it('reads only item.snoozed and item.woken of this card', () => {
    const events = [
      ev('a1', '2026-11-27T10:00:00Z', 'action.snoozed', { until: '2026-12-04', waits_for: K }),
      ev('x1', '2026-11-27T10:00:00Z', 'item.snoozed', { until: '2026-12-04', waits_for: K }, 'other'),
    ]
    expect(span(events)).toEqual([])
  })

  it('an event without a time, without a day or with a blank name is no wait', () => {
    expect(span([S('e1', null, '2026-12-04', K)])).toEqual([])
    expect(span([ev('e1', '2026-11-27T10:00:00Z', 'item.snoozed', { waits_for: K })])).toEqual([])
    expect(span([S('e1', '2026-11-27T10:00:00Z', '2026-12-04', '   ')])).toEqual([])
  })

  it('a snooze without a day still ends the earlier wait', () => {
    const events = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), ev('e2', '2026-11-29T10:00:00Z', 'item.snoozed', { waits_for: J })]
    expect(span(events)).toEqual([[K, '2026-11-27', '2026-11-29']])
  })

  it('the order of the input does not matter, the newest wait is first', () => {
    const e = [S('e1', '2026-11-27T10:00:00Z', '2026-12-04', K), W('e2', '2026-12-01T09:00:00Z'), S('e3', '2026-12-02T10:00:00Z', '2026-12-09', J), W('e4', '2026-12-03T09:00:00Z')]
    expect(pastWaits([e[3], e[1], e[2], e[0]], card(), TODAY)).toEqual(pastWaits(e, card(), TODAY))
    expect(pastWaits(e, card(), TODAY).map((w) => w.id)).toEqual(['e3', 'e1'])
  })
})

describe('waitDays', () => {
  it('prints both days as snooze days', () => {
    expect(waitDays({ from: '2026-11-27', to: '2026-12-04' }, TODAY)).toEqual({ from: '27. nóv.', to: '4. des.' })
  })

  it('a wait that began and ended on one day has no second day', () => {
    expect(waitDays({ from: '2026-12-08', to: '2026-12-08' }, TODAY)).toEqual({ from: '8. des.', to: null })
  })

  it('names the year after the last day when the wait did not end this year', () => {
    expect(waitDays({ from: '2026-11-27', to: '2026-12-04' }, '2027-02-01')).toEqual({ from: '27. nóv.', to: '4. des. 2026' })
    expect(waitDays({ from: '2026-12-08', to: '2026-12-08' }, '2027-02-01')).toEqual({ from: '8. des. 2026', to: null })
    expect(waitDays({ from: '2026-12-27', to: '2027-01-04' }, '2027-02-01')).toEqual({ from: '27. des.', to: '4. jan.' })
  })
})
```

- [ ] **Step 2: Run to see them fail.** `npx vitest run src/vinnubord/lib/waits.test.ts src/vinnubord/lib/history.test.ts`. Expected: `waits.test.ts` fails on the missing module, the new block of `history.test.ts` on the missing export.

- [ ] **Step 3: `history.ts`.** After `itemHistory`, verbatim (`timeOf` is the file's own helper):

```ts
// The card's own events (read once when its panel opens) and the board's events as
// one list of that card's events, without doubles, oldest first. An event only the
// board holds happened after the card's read and is kept; the board's copy of an
// event wins.
export function mergeItemEvents(own: Event[], board: Event[], itemId: string): Event[] {
  const byId = new Map<string, Event>()
  for (const e of own) if (e.item_id === itemId) byId.set(e.id, e)
  for (const e of board) if (e.item_id === itemId) byId.set(e.id, e)
  return [...byId.values()].sort(
    (a, b) => timeOf(a.created_at) - timeOf(b.created_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
```

- [ ] **Step 4: `waits.ts`**, the whole file, verbatim:

```ts
import { dayOf, snoozeDay } from './snooze'
import type { Event, Item } from './types'

// "Fyrri bið" on the Staða tab: the earlier waits on someone outside Huginn, read out
// of the card's own events (spec 2026-12-08, 5.9). Nothing is stored. An item.snoozed
// event with waits_for begins a wait. It ended on its day, or earlier on the day of
// the next item.snoozed or item.woken event of the card. The same name again before
// that is the same wait.

export const PAST_WAITS_SHOWN = 3

// from and to are UTC days like every snooze day. id is the event that began the wait.
export type PastWait = { id: string; who: string; reason: string | null; from: string; to: string }

const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

function text(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

// Newest first. today is the board's UTC day, never the clock.
export function pastWaits(events: Event[], item: Pick<Item, 'id' | 'waits_for'>, today: string): PastWait[] {
  const marks = events
    .filter((e) => e.item_id === item.id && (e.kind === 'item.snoozed' || e.kind === 'item.woken'))
    .map((e) => ({ e, at: Date.parse(e.created_at ?? '') }))
    .filter((m) => !Number.isNaN(m.at))
    .sort((a, b) => a.at - b.at || (a.e.id < b.e.id ? -1 : a.e.id > b.e.id ? 1 : 0))

  const waits: PastWait[] = []
  // The wait nothing has ended yet, if any.
  let running: PastWait | null = null
  for (const { e, at } of marks) {
    const day = dayOf(at)
    const data = e.data ?? {}
    const who = e.kind === 'item.snoozed' ? text(data.waits_for) : ''
    const until = e.kind === 'item.snoozed' && DAY.test(text(data.until)) ? text(data.until) : null
    const reason = text(data.reason) === '' ? null : text(data.reason)
    if (running) {
      if (until !== null && who === running.who && day < running.to) {
        // The same name again before the earlier wait ended: one wait, to the later day.
        running.to = until
        running.reason = reason ?? running.reason
        continue
      }
      // Anything else ends it: on its day, or on this day when that is earlier.
      if (day < running.to) running.to = day
      running = null
    }
    if (who !== '' && until !== null) {
      running = { id: e.id, who, reason, from: day, to: until }
      waits.push(running)
    }
  }
  if (running) {
    // Nothing ended the newest wait. While the card still carries its name it is the
    // wait the Staða tab shows as running or as "Komið aftur": not history yet.
    if (text(item.waits_for) === running.who) waits.pop()
    else if (today < running.to) running.to = today
  }
  // A day written by hand can lie before the start.
  for (const w of waits) if (w.to < w.from) w.to = w.from
  return waits.reverse()
}

// The days of a wait as its line prints them: '27. nóv.' and '4. des.'. to is null
// when the wait began and ended on the same day. The year follows the last day when
// the wait did not end in the year of today.
export function waitDays(wait: Pick<PastWait, 'from' | 'to'>, today: string): { from: string; to: string | null } {
  const year = wait.to.slice(0, 4) === today.slice(0, 4) ? '' : ` ${wait.to.slice(0, 4)}`
  if (wait.from === wait.to) return { from: snoozeDay(wait.from) + year, to: null }
  return { from: snoozeDay(wait.from), to: snoozeDay(wait.to) + year }
}
```

- [ ] **Step 5: Run.** `npx vitest run src/vinnubord/lib/waits.test.ts src/vinnubord/lib/history.test.ts` and `npm run build`. Expected: green.

- [ ] **Step 6: Commit.** `git add src/vinnubord/lib/waits.ts src/vinnubord/lib/waits.test.ts`, then `git commit -am "feat(vinnubord): pastWaits reads the earlier outside waits out of a card's events"`

Verification set: the two commands of Step 5. Nothing else.

---

### Task 2: The card's own events and the Saga tab

**Files:**
- Modify: `src/vinnubord/lib/api.ts` (append only), `src/vinnubord/components/ItemPanel.tsx`, `src/vinnubord/components/panel/HistoryTab.tsx`
- Create: `src/vinnubord/hooks/useItemEvents.ts`
- Modify: `src/shared/i18n/locales/en.json`, `is.json`

**Interfaces:**
- Consumes: `mergeItemEvents(own, board, itemId)` (Task 1).
- Produces: `loadItemEvents(itemId: string): Promise<Event[]>` from `api.ts`; `type ItemEventsState = 'loading' | 'ready' | 'failed'` and `useItemEvents(itemId: string, boardEvents: Event[]): { events: Event[]; state: ItemEventsState; retry: () => void }` from `hooks/useItemEvents.ts`; in `ItemPanel` the constant `itemEvents` holds the hook's result (Task 3 reads `itemEvents.events`). The five strings below.

- [ ] **Step 1: The strings.** First, before any key is added, `node scripts/translate-is.mjs --dry-run` must print `0 to translate`. If it prints more, the cache copy is missing: copy `src/shared/i18n/locales/.is.cache.json` from the main checkout and run it again. Then in `en.json` add the four `vinnubord.panel.act` keys right after the `waitWas` line and `vinnubord.history.partial` right after the `other` line of `vinnubord.history` (neither at the end of its object, where another J plan may append). Run `npm run translate`, then set the Icelandic values in `is.json`:

| Key | English | Icelandic (verbatim) |
| --- | --- | --- |
| `vinnubord.panel.act.waitPastHead` | `Earlier waits` | `Fyrri bið` |
| `vinnubord.panel.act.waitPast` | `{{who}}, {{from}} to {{to}}` | `{{who}}, {{from}} til {{to}}` |
| `vinnubord.panel.act.waitPastDay` | `{{who}}, {{day}}` | `{{who}}, {{day}}` |
| `vinnubord.panel.act.waitPastAll` | `Show all ({{count}})` | `Sýna allar ({{count}})` |
| `vinnubord.history.partial` | `Could not load the whole history of the card. Only the newest part is shown.` | `Ekki tókst að sækja alla sögu spjaldsins. Hér sést aðeins það nýjasta.` |

  The wait lines carry no period of their own after the last day: "4. des." ends in the period of the month, "9. maí" in none. Check: `git diff src/shared/i18n/locales/is.json` adds these five lines and changes no other, and `node scripts/translate-is.mjs --dry-run` prints `0 to translate`. If the diff touches other keys, the cache copy is missing: restore `is.json`, copy `.is.cache.json` from the main checkout and run again.

- [ ] **Step 2: `api.ts`.** After the last line of the file (the closing brace of `deleteTag`), a blank line and then verbatim:

```ts
// Every event of one card, oldest first. loadBoard holds only the newest EVENTS_LIMIT
// events of the whole project, so the panel of a card reads that card's own history
// here when it opens (hooks/useItemEvents.ts). Read in pages like the lists of
// loadBoard. The order is written here and not in BOARD_ORDER, which has a CLI copy
// and lists only what loadBoard pages through; it ends in the key, so it is total.
export async function loadItemEvents(itemId: string): Promise<Event[]> {
  const events = await fetchAll((from, to) =>
    supabase.from('hg_events').select('*', { count: 'exact' }).eq('item_id', itemId).order('created_at').order('id').range(from, to),
  )
  if (events.error) fail('Gat ekki sótt sögu spjaldsins.', events.error)
  return events.data as Event[]
}
```

  Nothing above it changes, the import block included.

- [ ] **Step 3: `hooks/useItemEvents.ts`**, the whole file, verbatim:

```ts
import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadItemEvents } from '../lib/api'
import { mergeItemEvents } from '../lib/history'
import type { Event } from '../lib/types'

export type ItemEventsState = 'loading' | 'ready' | 'failed'

// Every event of one card. loadBoard holds only the newest EVENTS_LIMIT events of the
// whole project, so the panel reads its own card's events once when it opens (the
// panel is keyed by item id) and merges them by id with the board's list, which
// brings the new ones with every realtime refetch. A refetch of the board never reads
// the card's events again; retry does. While the read runs, and after one that
// failed, events holds what the board has.
export function useItemEvents(
  itemId: string,
  boardEvents: Event[],
): { events: Event[]; state: ItemEventsState; retry: () => void } {
  const [own, setOwn] = useState<Event[]>([])
  const [state, setState] = useState<ItemEventsState>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setState('loading')
    loadItemEvents(itemId).then(
      (rows) => {
        if (!alive) return
        setOwn(rows)
        setState('ready')
      },
      (e: unknown) => {
        console.error(e)
        if (alive) setState('failed')
      },
    )
    return () => {
      alive = false
    }
  }, [itemId, attempt])

  const events = useMemo(() => mergeItemEvents(own, boardEvents, itemId), [own, boardEvents, itemId])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { events, state, retry }
}
```

- [ ] **Step 4: `ItemPanel.tsx`.** Import `useItemEvents` from `'../hooks/useItemEvents'`. Right after the line `const bodyRef = useRef<HTMLDivElement | null>(null)`:

```tsx
  // Every event of this card: read once when the panel opens, then kept current by the
  // board's own list (hooks/useItemEvents.ts). Staða reads the earlier waits out of
  // it and Saga shows it whole.
  const itemEvents = useItemEvents(item.id, data.events)
```

  `HistoryTab` gets `events={itemEvents.events}` in place of `events={data.events}`, plus `state={itemEvents.state}` and `onRetry={itemEvents.retry}`. `latestForeignAt(data.events, ...)` and the `markRead` effect keep reading `data.events`: a new event by someone else always comes with the board's list. Nothing else in the file changes in this task.

- [ ] **Step 5: `HistoryTab.tsx`.** Import `type ItemEventsState` from `'../../hooks/useItemEvents'`. `Props` gains `state: ItemEventsState` and `onRetry: () => void`, and the comment above the component gains: `events is the card's whole history (its own read merged with the board's list); while that read runs, and after it failed, it is what the board has.` The start of the body, from `const entries` down to the old empty line, becomes:

```tsx
  const entries = itemHistory(events, comments, itemId)
  // After a failed read the board's events still show, under one line that says so.
  const partial = state === 'failed' && (
    <p className="hg-pn-meta">
      {t('vinnubord.history.partial')}
      <button type="button" className="hg-btn" onClick={onRetry}>
        {t('vinnubord.board.retry')}
      </button>
    </p>
  )
  if (entries.length === 0) {
    if (state === 'failed') return partial
    // An old card can have nothing among the board's events: not empty, still loading.
    return <p className="hg-pn-muted">{t(state === 'loading' ? 'vinnubord.loading' : 'vinnubord.panel.history.empty')}</p>
  }
```

  and the list is returned as `<>{partial}<ol className="hg-history">...</ol></>`, the `ol` unchanged. What the Saga tab shows, decided here: while the read runs, the board's events of the card with no loading line (the read takes well under a second and Saga is not the tab a panel opens on); "Hleður" in place of "Ekkert hefur gerst ennþá." only when the board has none yet; after a failure the board's events under the line `Ekki tókst að sækja alla sögu spjaldsins. Hér sést aðeins það nýjasta.` with the button "Reyna aftur" (`vinnubord.board.retry`, an existing key), which reads again.

- [ ] **Step 6: Run.** `npm run test`, `npm run build` and `node scripts/translate-is.mjs --dry-run`. Expected: green, green, `0 to translate`.

- [ ] **Step 7: Commit.** `git add src/vinnubord/hooks/useItemEvents.ts`, then `git commit -am "feat(vinnubord): the panel reads every event of its card, the Saga tab shows the whole history"`

The review reads three things the tests cannot: the query goes through `fetchAll` with `count: 'exact'` and an order that ends in `id` (a card with more than 1000 events is read whole); the effect of the hook depends on `itemId` and `attempt` only (a realtime refetch does not read again); and no line of `api.ts` above the new function changed.

Verification set: the three commands of Step 6. The browser walk is Task 4. Nothing else.

---

### Task 3: "Fyrri bið" on the Staða tab

**Files:**
- Create: `src/vinnubord/components/panel/PastWaits.tsx`
- Modify: `src/vinnubord/components/panel/ItemSnooze.tsx`, `src/vinnubord/components/panel/StatusTab.tsx`, `src/vinnubord/components/ItemPanel.tsx`
- Modify: `src/vinnubord/vinnubord.css`

**Interfaces:**
- Consumes: `pastWaits`, `waitDays`, `PAST_WAITS_SHOWN`, `PastWait` (Task 1); `itemEvents.events` in `ItemPanel` and the four `waitPast*` strings (Task 2).
- Produces: `PastWaits({ events, item, today }: { events: Event[]; item: Item; today: string })`; `ItemSnooze` and `StatusTab` each gain the prop `events: Event[]`.

Where it sits, decided here: the spec puts the list "í sama kafla og takkarnir", under them. The two snooze menus hang from their section and open under its bottom edge (`.hg-pn-sec > .hg-snooze` in `vinnubord.css`, bið H1), so a list inside that section would push both menus down under the list. "Fyrri bið" is therefore a section of its own right after the snooze section, `--hg-waits-gap` (12 px) under it instead of the 22 px between sections, so the two read as one chapter and no existing rule changes.

- [ ] **Step 1: `PastWaits.tsx`**, the whole file, verbatim:

```tsx
import { useTranslation } from 'react-i18next'
import type { Event, Item } from '../../lib/types'
import { PAST_WAITS_SHOWN, pastWaits, waitDays, type PastWait } from '../../lib/waits'

// "Fyrri bið": the earlier waits of the card on someone outside Huginn, newest first,
// read out of the card's events (lib/waits.ts). The three newest show, the rest open
// with "Sýna allar (n)". Nothing is drawn when there are none. The wait the card
// still carries is not here: ItemSnooze shows it above.
export function PastWaits({ events, item, today }: { events: Event[]; item: Item; today: string }) {
  const { t } = useTranslation()
  const waits = pastWaits(events, item, today)
  if (waits.length === 0) return null

  const row = (wait: PastWait) => {
    const days = waitDays(wait, today)
    return (
      <li key={wait.id} className="hg-wait">
        <span>
          {days.to === null
            ? t('vinnubord.panel.act.waitPastDay', { who: wait.who, day: days.from })
            : t('vinnubord.panel.act.waitPast', { who: wait.who, from: days.from, to: days.to })}
        </span>
        {wait.reason !== null && <span className="hg-wait-why">{wait.reason}</span>}
      </li>
    )
  }

  return (
    <section className="hg-pn-sec hg-waits">
      <h3>{t('vinnubord.panel.act.waitPastHead')}</h3>
      <ul className="hg-waits-list">{waits.slice(0, PAST_WAITS_SHOWN).map(row)}</ul>
      {waits.length > PAST_WAITS_SHOWN && (
        <details className="hg-details">
          <summary>{t('vinnubord.panel.act.waitPastAll', { count: waits.length })}</summary>
          <ul className="hg-waits-list">{waits.slice(PAST_WAITS_SHOWN).map(row)}</ul>
        </details>
      )}
    </section>
  )
}
```

  The count in "Sýna allar (n)" is the number of all earlier waits. The fold is a `details` like "Afgreitt (n)" in the action list, so it needs no state and survives a refetch. The reason stands after the line as a span of its own in the muted colour, with no comma: "4. des." already ends in a period.

- [ ] **Step 2: `ItemSnooze.tsx`.** The props become `{ item, day, events }: { item: Item; day: BoardToday; events: Event[] }` (import the type `Event` and `PastWaits`). The early `return null` stays as it is, first. The final `return` wraps the existing section, unchanged, in a fragment and adds the list after it:

```tsx
  return (
    <>
      <section className="hg-pn-sec">
        {body}
        {error && (
          <p className="hg-pn-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <PastWaits events={events} item={item} today={day.today} />
    </>
  )
```

  Add to the comment above the component: `Under the section, PastWaits lists the earlier outside waits ("Fyrri bið") in every one of these states. A parked or closed card gets neither.`

- [ ] **Step 3: `StatusTab.tsx` and `ItemPanel.tsx`.** `StatusTab`: `Props` gains `events: Event[]` with the comment `// Every event of the card (useItemEvents in ItemPanel), for "Fyrri bið".`, the type `Event` joins the import from `'../../lib/types'`, the component takes `events` and renders `<ItemSnooze item={item} day={day} events={events} />`. `ItemPanel`: `StatusTab` gets `events={itemEvents.events}`.

- [ ] **Step 4: `vinnubord.css`.** In the token block `/* ---------- Action row, action reader, snooze menu ---------- */`, right after the `--hg-snooze-pair-gap` line:

```css
  --hg-waits-gap: 12px; /* "Fyrri bið" under the two snooze menus: closer than a section, one chapter */
  --hg-wait-pad: 4px 0;
  --hg-wait-gap: 2px 8px; /* one earlier wait: between its lines when the reason wraps, and beside it */
```

  And right after the rule `.hg-pn-sec > .hg-snooze .hg-snooze-menu { right: auto; left: 0; }`:

```css
/* "Fyrri bið": the earlier outside waits of the card, under the two snooze menus. A
   section of its own, so the menus still hang from their own section and open right
   under their buttons, but close to it, so the two read as one chapter. */
.hg-pn-sec + .hg-pn-sec.hg-waits { margin-top: var(--hg-waits-gap); }
.hg-waits-list { list-style: none; margin: 0; padding: 0; }
.hg-wait {
  display: flex; flex-wrap: wrap; gap: var(--hg-wait-gap); padding: var(--hg-wait-pad);
  font-size: var(--hg-pn-small-size); color: var(--hg-ink-2); overflow-wrap: anywhere;
}
.hg-wait-why { color: var(--hg-ink-3); }
```

  The heading takes the existing `.hg-pn-sec h3` rule and the fold the existing `.hg-details` rules. No other rule changes.

- [ ] **Step 5: Run.** `npm run test` and `npm run build`. Expected: green.

- [ ] **Step 6: Commit.** `git add src/vinnubord/components/panel/PastWaits.tsx`, then `git commit -am "feat(vinnubord): Fyrri bið under the snooze buttons on the Staða tab"`

Verification set: the two commands of Step 5. The browser walk is Task 4. Nothing else.

---

### Task 4: The walk and docs

**Files:**
- Modify: `CLAUDE.md`
- Create: `docs/progress/NN-oskir-j4.md` (NN is the next free number in `docs/progress/` at build time, 31 or later)

- [ ] **Step 1: Walk it** on the worktree's own preview (`npm run build && npm run preview`, port 4173, or the port vite prints when another worktree's preview holds that one), route `/p/metta`, signed in as the smoke user (`claude@huginn.pro`, password `HG_SMOKE_PASSWORD` in `.env`), on one scratch card: `node cli/huginn.mjs item create --project metta --title "Prófanir: saga fyrri biðar" --status waiting --waiting-on C --json`. Keep the full id from the output. T is the UTC day of the walk; days in the CLI are `YYYY-MM-DD`. Every SQL statement goes through the Supabase MCP `execute_sql` on project `czdjxtsjgughimlazdmu` (confirm the ref with `list_projects` first) and names that one card by its id. No other row of the live database is written, and nothing is deleted. Steps 1 to 9 at 1440 by 900.
  1. Open the card. Staða shows "Fresta spjaldi" and "Bíður utanaðkomandi" and no "Fyrri bið". The network log holds exactly one request to `/rest/v1/hg_events` with `item_id=eq.<id>`.
  2. "Bíður utanaðkomandi": name `Karen hjá Brynju`, reason `Tilboð sent`, "Eftir viku". While the wait runs there is no "Fyrri bið". "Taka upp núna": without closing the panel, the heading `Fyrri bið` appears under the two buttons with one line, `Karen hjá Brynju, <T>`, and `Tilboð sent` after it in the muted colour. The network log still holds exactly one request with `item_id=eq.`.
  3. Open "Fresta spjaldi" while "Fyrri bið" shows: the menu opens right under the row of the two buttons and lies over the list, not under it. Esc closes it.
  4. Two more waits through the web, each taken up at once: `Jón hjá RV` with "Á morgun" and no reason, then `Anna í prentsmiðjunni` with "Eftir viku" and no reason. "Fyrri bið" holds three lines, newest first (Anna, Jón, Karen), and no "Sýna allar".
  5. The same name twice from the CLI, with no wake between: `node cli/huginn.mjs item snooze <id> --project metta --until <T+7> --waits-for "Karen hjá Brynju"`, then `node cli/huginn.mjs item snooze <id> --project metta --until <T+14> --waits-for "Karen hjá Brynju" --reason "Ítrekað"`. Staða reads `Bíður: Karen hjá Brynju, gá aftur <T+14>, Ítrekað`, and "Fyrri bið" still holds the same three lines: the wait the card carries is not in it.
  6. SQL: `update hg_items set snoozed_until = current_date where id = '<id>'`. Staða reads `Komið aftur. Beðið var eftir Karen hjá Brynju.` above the two menus, and "Fyrri bið" still holds three lines.
  7. "Fresta spjaldi", "Á morgun": Staða reads `Frestað til <T+1>`, and "Fyrri bið" now holds four waits, three lines and `Sýna allar (4)`. The top line is `Karen hjá Brynju, <T>` with `Ítrekað` after it (two snoozes with one name and the day written by SQL are one wait). "Taka upp núna".
  8. Make the days pass. First `select kind, created_at, data from hg_events where item_id = '<id>' and kind in ('item.snoozed', 'item.woken') order by created_at, id`: eleven rows, in the order snoozed, woken, snoozed, woken, snoozed, woken, snoozed, snoozed, snoozed, snoozed, woken. If the rows differ, stop and correct the list of offsets below before running it. Then:

     ```sql
     with marks as (
       select id, row_number() over (order by created_at, id) as n
       from hg_events
       where item_id = '<id>' and kind in ('item.snoozed', 'item.woken')
     )
     update hg_events e
        set created_at = e.created_at - make_interval(days => d.days)
       from marks m
       join (values (1, 30), (2, 27), (3, 24), (4, 21), (5, 18), (6, 15), (7, 12), (8, 9), (9, 6)) as d(n, days) on d.n = m.n
      where e.id = m.id;
     ```

     The last two events stay on T. Close the panel and open the card again.
  9. "Fyrri bið" reads, newest first: `Karen hjá Brynju, <T-12> til <T>` with `Ítrekað` (one wait from three snoozes, ended on its day), `Anna í prentsmiðjunni, <T-18> til <T-15>`, `Jón hjá RV, <T-24> til <T-21>` (both ended early, on the day they were taken up), and behind `Sýna allar (4)`: `Karen hjá Brynju, <T-30> til <T-27>` with `Tilboð sent`. Days print as "27. nóv.". The Saga tab starts with `setti spjaldið í bið eftir Karen hjá Brynju til <T+7>` stamped thirty days ago (the card's own "stofnaði verkið" comes after it: an artefact of step 8), and its number of rows (`.hg-hist` in `#hg-tabpanel-history`) equals `select (select count(*) from hg_events where item_id = '<id>' and kind <> 'comment.added') + (select count(*) from hg_comments where item_id = '<id>')`. Then `select count(*) from hg_events where project_id = (select project_id from hg_items where id = '<id>') and created_at > (select min(created_at) from hg_events where item_id = '<id>')`: over 500 means the oldest events of the card are outside what the board loads and show only through the card's own read. Write the number in the progress doc; if it is 500 or less, say there that this proof rests on the request of step 1 and the unit tests.
  10. At 390 by 844, the card open again: the four lines and the reasons wrap inside the sheet, `Sýna allar (4)` opens the fourth, and "Fresta spjaldi" still opens under the two buttons.
  11. The failed read. With the browser tool's page code (Playwright): `await page.route((url) => url.pathname.endsWith('/rest/v1/hg_events') && url.searchParams.has('item_id'), (route) => route.abort())`. Close the panel and open the card: Staða shows no error line (and "Fyrri bið" only what the board's events give, which may be nothing). Saga shows `Ekki tókst að sækja alla sögu spjaldsins. Hér sést aðeins það nýjasta.` with the button `Reyna aftur` above the rows. Then `await page.unrouteAll()` and press `Reyna aftur`: the line goes and the rows of step 9 are back.

  Take a screenshot of step 9 (Staða with the fold open) and of step 10 into `.playwright-mcp/shots/` and name them in the report. Then drop the card: `node cli/huginn.mjs item set <id> --project metta --status dropped --force`.

- [ ] **Step 2: `CLAUDE.md`.** In "Current state", after the last bullet of the card's plans:

  ```markdown
  - Óskir J4 (2026-12): the earlier outside waits of a card and its whole history, no migration. A card's panel reads every event of that card when it opens (`loadItemEvents`, in pages) and merges them by id with the board's newest events (`useItemEvents`, `mergeItemEvents`); `pastWaits` in `lib/waits.ts` reads the earlier waits out of them. The Staða tab lists them under the two snooze buttons as "Fyrri bið" (the three newest, the rest behind "Sýna allar (n)"), and the Saga tab shows the whole history of the card, not only what is among the board's newest 500 events. See `docs/progress/NN-oskir-j4.md`.
  ```

  Add the progress doc to the sentence that starts "Open items are listed in". In "Folder structure": add `waits (the earlier outside waits of a card, read from its events), ` after `snooze (snooze day rules, the snoozed card), `, add `useItemEvents (every event of the open card, merged with the board's), ` after `useBoardData (load + realtime + live flag), `, and add `PastWaits, ` after `ItemSnooze, ` in the `panel/` line. In "Design System", a new paragraph after the "Núna C" paragraph:

  ```markdown
  Óskir J4 (2026-12) adds `--hg-waits-gap` and `--hg-wait-pad|gap` in the action row, action reader and snooze menu token block. Classes: `.hg-waits` (the "Fyrri bið" section: a `.hg-pn-sec` of its own that sits `--hg-waits-gap` under the snooze section, because the two snooze menus hang from the bottom edge of theirs), `.hg-waits-list`, `.hg-wait` (one earlier wait) and `.hg-wait-why` (its reason, muted). The heading and the "Sýna allar (n)" fold reuse `.hg-pn-sec h3` and `.hg-details`.
  ```

  In "Key Patterns", a new bullet after the bullet "Snooze is a day, and what is "mine now" is computed":

  ```markdown
  - **A card's history is read when its panel opens.** `loadBoard` holds only the newest `EVENTS_LIMIT` events of the project, so `ItemPanel` reads every event of its card once on open (`useItemEvents` calls `loadItemEvents`, which pages through `hg_events` by `item_id` in the order `created_at`, `id`) and merges them by id with `data.events` (`mergeItemEvents` in `lib/history.ts`). A realtime refetch never reads the card's events again: new events come with the board's list. While the read runs, and after one that failed, the tabs show what the board has; only the Saga tab says so after a failure, with "Reyna aftur". The Saga tab and "Fyrri bið" read the merged list, `markRead` still reads `data.events`. `pastWaits` in `lib/waits.ts` turns the `item.snoozed` and `item.woken` events into the earlier waits on someone outside: a wait ended on its day, or earlier on the day of the next of those events; the same name again before that is the same wait; and the wait the card still carries (`waits_for` on the item, with nothing after it) is left out until the card lets go of the name. Days are UTC days and today is passed in. A change of only the name on the same snooze day logs no event (0020), so such a wait is not in the history.
  ```

  And in the bullet "An action is read and answered in its reader", in the sentence that lists the hand written strings: the list in brackets after `vinnubord.panel.act.wait*` becomes `(waitOutside, waitWho, waitState, waitBack, waitWas, waitPastHead, waitPast, waitPastDay, waitPastAll)`, and `` `vinnubord.history.partial`, `` is added after `` `vinnubord.history.itemWaitsFor`, ``.

- [ ] **Step 3: `docs/progress/NN-oskir-j4.md`**, in the shape of `docs/progress/30-bid-h1.md` (what was built, rulings, the walk with its numbers and screenshots, what Heimir checks, open). "What Heimir checks" holds at least:
  1. On a real card that waited on someone outside and was taken up, or came back and moved on: the Staða tab shows "Fyrri bið" under the two buttons, with who, from which day to which day, and the reason.
  2. The Saga tab of an old card reaches back to "stofnaði verkið".
  3. On the phone: the lines of "Fyrri bið" wrap inside the sheet, and the two menus still open under their buttons.
  4. The decisions he has not seen: the list is a block of its own right under the buttons; a wait set and taken up on the same day is listed, with one day; the year follows the last day when a wait ended in an earlier year; the wait the card still carries is not in the list until the card lets go of the name; after a failed read only the Saga tab says so.

  "Open" holds at least: a change of only the name on the same snooze day logs no event (0020), so that wait is not in the history; a panel left open while more than 500 newer events land in the project can lose an event of its card from Saga until the card is opened again; the walk left events moved back in time on the dropped scratch card; the cache entries of "Merge".

- [ ] **Step 4: Commit.** `git add docs/progress/NN-oskir-j4.md`, then `git commit -am "docs(vinnubord): óskir J4, the earlier waits and the whole history of a card"`

Verification set: the walk of Step 1, route `/p/metta` at 1440 by 900 and 390 by 844. Nothing else.

---

## Merge

After the Fable review of `git diff main...HEAD` is clean (and every fix round reviewed): `git fetch origin`, `git rebase origin/main`, `npm run test`, `npm run build`, `git push origin HEAD:main`. Another J plan may have landed: a conflict in `en.json`, `is.json` or `CLAUDE.md` is two additions at one place, so keep both sides (`is.json` keys stay in alphabetical order, and the one long line of `CLAUDE.md` that lists the hand written strings takes both edits), never drop a line of the other plan. There is no migration.

Then, in the main checkout, `git pull --ff-only` and add this plan's cache entries to the main checkout's translation cache. Do not copy the file over it: another J plan built at the same time adds its own entries, and a copy would drop them.

```bash
node -e "const fs=require('fs');const [from,to]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(from,'utf8'));const b=JSON.parse(fs.readFileSync(to,'utf8'));for(const k of Object.keys(a))if(!(k in b))b[k]=a[k];fs.writeFileSync(to,JSON.stringify(Object.fromEntries(Object.keys(b).sort().map((k)=>[k,b[k]])),null,2)+String.fromCharCode(10))" .superpowers/wt/oskir-j4/src/shared/i18n/locales/.is.cache.json src/shared/i18n/locales/.is.cache.json
```

`node scripts/translate-is.mjs --dry-run` in the main checkout then prints `0 to translate`. Then remove the worktree and delete the branch. Then run `node "D:/Claude Code/Huginn/huginn/cli/huginn.mjs" sync` from `D:/Claude Code/metta2/metta2_new` (outside this repo), `npm run check:escapes` there, commit `docs/huginn` and push its main.

## Huginn writes (the controller, not an implementer)

Every command carries `--project metta`. The plan row id is in the prompt that started the session.

- At the start: `plan set <plan id> --project metta --status building`.
- After the merge: `file add 03a9bf9a docs/progress/NN-oskir-j4.md --project metta --repo-path docs/progress/NN-oskir-j4.md --note "Óskir J4: saga fyrri biðar, hvað var byggt og hvað Heimir prófar, í Huginn repoinu"`, one `ruling add` for each ruling of the build, then `plan set <plan id> --project metta --status done`.
- Last: the next step and prompt by the file `docs/superpowers/plans/2026-12-08-oskir-prompts.md`.
