import { useEffect, useSyncExternalStore } from 'react'
import { fileUrls } from '../lib/api'
import { PICTURE_URL_REUSE_MS, urlsToAsk } from '../lib/pictures'

// Signed thumbnail urls of chat pictures, kept for the life of the tab. A render, a refetch
// or a reopened panel asks nothing; an entry is asked again PICTURE_URL_REUSE_MS after it
// was signed (urlsToAsk). '' is a path the server did not sign, so a missing object is not
// asked on every render.
const cache = new Map<string, { url: string; at: number }>()
// Paths whose batch is on its way, so two users of the hook never ask the same path twice.
const asking = new Set<string>()
let version = 0
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getVersion = (): number => version

// A thumbnail failed to load. When its url was signed more than PICTURE_URL_REUSE_MS ago it
// may have run out with no render since (a lazy img scrolled into view), so the entry goes and
// every user draws again, which asks a fresh url. A fresh url that fails is left alone, so a
// picture that will not decode never loops.
export function staleUrl(path: string): void {
  const got = cache.get(path)
  if (!got || Date.now() - got.at <= PICTURE_URL_REUSE_MS) return
  cache.delete(path)
  version += 1
  for (const listener of listeners) listener()
}

// The url of each path as soon as it is signed. Every mounted user draws again when a batch
// lands. A failed batch changes nothing, so it never loops: the next render asks again.
export function usePictureUrls(paths: string[]): (path: string) => string | undefined {
  // Read only to draw again when a batch lands; the urls themselves come from cache.
  useSyncExternalStore(subscribe, getVersion)

  // No dependency list on purpose: runs after every render, and urlsToAsk keeps it cheap.
  useEffect(() => {
    const need = urlsToAsk(paths, cache, Date.now()).filter((p) => !asking.has(p))
    if (need.length === 0) return
    for (const p of need) asking.add(p)
    fileUrls(need).then(
      (urls) => {
        const at = Date.now()
        for (const p of need) {
          cache.set(p, { url: urls.get(p) ?? '', at })
          asking.delete(p)
        }
        version += 1
        for (const listener of listeners) listener()
      },
      (e: unknown) => {
        console.error(e)
        for (const p of need) asking.delete(p)
      },
    )
  })

  return (path: string) => cache.get(path)?.url || undefined
}
