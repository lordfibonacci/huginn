import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import { PicturesLost, type PictureInput } from '../lib/api'
import { pasteTakes, takePictures } from '../lib/pictures'

// url is an object url of the file, for the thumbnail above the field.
export type WaitingPicture = { id: string; file: File; name: string; url: string }

// The pictures that wait in one chat field, and one send with them. It takes the place of
// useAsyncAction in a chat field: busy and error are its own.
export function useComposePictures(): {
  waiting: WaitingPicture[]
  busy: boolean
  error: string | null // a refused picture or a failed send
  add: (files: File[], pasted: boolean) => void
  remove: (id: string) => void
  onPaste: (e: ClipboardEvent<HTMLTextAreaElement>) => void
  send: (write: (pictures: PictureInput[]) => Promise<void>) => Promise<'sent' | 'partly' | 'failed'>
} {
  const [waiting, setWaiting] = useState<WaitingPicture[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Mirrors of waiting and busy, set at once, so two calls in one tick see each other.
  const list = useRef<WaitingPicture[]>([])
  const running = useRef(false)
  const alive = useRef(true)

  // The new list goes to the ref and to state together; side effects stay outside setState.
  const put = useCallback((next: WaitingPicture[]) => {
    list.current = next
    if (alive.current) setWaiting(next)
  }, [])

  // On unmount every url is revoked and the list emptied, ref and state alike, so a remount
  // (Fast Refresh, a hidden Activity shown again) starts with no dead thumbnails.
  useEffect(() => {
    alive.current = true
    return () => {
      for (const p of list.current) URL.revokeObjectURL(p.url)
      put([])
      alive.current = false
    }
  }, [put])

  const add = useCallback(
    (files: File[], pasted: boolean) => {
      if (running.current) return
      const now = list.current
      const result = takePictures(
        now.map((p) => p.name),
        files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
        pasted,
        new Date(),
      )
      if (result.taken.length > 0) {
        const added = result.taken.map(({ index, name }) => ({
          id: crypto.randomUUID(),
          file: files[index],
          name,
          url: URL.createObjectURL(files[index]),
        }))
        put([...now, ...added])
      }
      setError(result.error)
    },
    [put],
  )

  const remove = useCallback(
    (id: string) => {
      if (running.current) return
      const gone = list.current.find((p) => p.id === id)
      if (!gone) return
      put(list.current.filter((p) => p.id !== id))
      URL.revokeObjectURL(gone.url)
      setError(null)
    },
    [put],
  )

  const onPaste = useCallback(
    (e: ClipboardEvent<HTMLTextAreaElement>) => {
      // While a send runs no picture is taken, and the paste is left to the browser.
      if (running.current) return
      const files = pasteTakes(e.clipboardData.getData('text/plain'), Array.from(e.clipboardData.files))
      if (files.length === 0) return
      e.preventDefault()
      add(files, true)
    },
    [add],
  )

  const send = useCallback(
    async (write: (pictures: PictureInput[]) => Promise<void>): Promise<'sent' | 'partly' | 'failed'> => {
      if (running.current) return 'failed'
      running.current = true
      const sending = list.current
      setBusy(true)
      setError(null)
      // The pictures in sending that leave the list: their urls are revoked and the rest stay.
      const drop = (leave: WaitingPicture[]) => {
        const ids = new Set(leave.map((p) => p.id))
        put(list.current.filter((p) => !ids.has(p.id)))
        for (const p of leave) URL.revokeObjectURL(p.url)
      }
      try {
        await write(sending.map((p) => ({ file: p.file, name: p.name })))
        drop(sending)
        return 'sent'
      } catch (e) {
        console.error(e)
        if (e instanceof PicturesLost) {
          drop(sending.filter((_, i) => !e.lost.includes(i)))
          if (alive.current) setError(e.message)
          return 'partly'
        }
        if (alive.current) setError(e instanceof Error ? e.message : String(e))
        return 'failed'
      } finally {
        running.current = false
        if (alive.current) setBusy(false)
      }
    },
    [put],
  )

  return { waiting, busy, error, add, remove, onPaste, send }
}
