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
