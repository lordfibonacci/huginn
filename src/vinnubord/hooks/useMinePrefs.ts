import { useCallback, useState } from 'react'
import {
  DEFAULT_MINE_PREFS,
  mineKey,
  parseMinePrefs,
  serializeMinePrefs,
  type MineFilter,
  type MinePrefs,
  type MineSort,
} from '../lib/mineView'

function read(key: string): MinePrefs {
  try {
    return parseMinePrefs(localStorage.getItem(key))
  } catch {
    return { ...DEFAULT_MINE_PREFS }
  }
}

function write(key: string, prefs: MinePrefs) {
  try {
    localStorage.setItem(key, serializeMinePrefs(prefs))
  } catch {
    // Storage can be blocked (private mode). The choice still holds for this page.
  }
}

// The filter, the sort and the fold of the open group of "Hjá þér núna" for one
// project in this browser, kept in localStorage under hg.mine.<projectId>, on every
// width. Switching project reads that project's own choice. Every setter writes at once.
export function useMinePrefs(projectId: string) {
  const key = mineKey(projectId)
  const [state, setState] = useState(() => ({ key, prefs: projectId ? read(key) : { ...DEFAULT_MINE_PREFS } }))

  // A new project during render: adopt its stored choice before painting.
  let current = state
  if (state.key !== key) {
    current = { key, prefs: projectId ? read(key) : { ...DEFAULT_MINE_PREFS } }
    setState(current)
  }

  // Writes from the current prefs, then sets the state, never inside an updater.
  const prefs = current.prefs
  const save = useCallback(
    (next: MinePrefs) => {
      if (projectId) write(key, next)
      setState({ key, prefs: next })
    },
    [key, projectId],
  )
  const setFilter = useCallback((filter: MineFilter) => save({ ...prefs, filter }), [prefs, save])
  const setSort = useCallback((sort: MineSort) => save({ ...prefs, sort }), [prefs, save])
  const setOpen = useCallback((open: boolean) => save({ ...prefs, open }), [prefs, save])

  return { prefs, setFilter, setSort, setOpen }
}
