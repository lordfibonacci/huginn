import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { staleUrl, usePictureUrls } from '../../hooks/usePictureUrls'
import { fileUrl } from '../../lib/api'
import type { FileRow } from '../../lib/types'

type Props = {
  pictures: FileRow[] // the pictures of one message, in order
  alone: boolean // the message has no text
}

// The pictures of one message, inside its bubble under the text. Each is a fixed box, so
// a picture that loads late moves nothing. A click opens the full picture in a new tab
// through a fresh signed url, the way the Skjöl tab opens a file. Nothing is drawn
// without pictures.
export function MessagePictures({ pictures, alone }: Props) {
  const { t } = useTranslation()
  const urlOf = usePictureUrls(pictures.map((p) => p.storage_path))
  const [error, setError] = useState<string | null>(null)
  // Signed urls of pictures whose new tab was blocked, shown as a link to tap.
  const [links, setLinks] = useState<Record<string, string>>({})
  const opening = useRef(new Set<string>())

  if (pictures.length === 0) return null

  const open = async (file: FileRow) => {
    setError(null)
    if (opening.current.has(file.id)) return
    opening.current.add(file.id)
    // The tab opens inside the tap so it is not blocked as a popup.
    const tab = window.open('', '_blank')
    try {
      const url = await fileUrl(file.storage_path)
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else {
        setLinks((l) => ({ ...l, [file.id]: url }))
      }
    } catch (e) {
      console.error(e)
      tab?.close()
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      opening.current.delete(file.id)
    }
  }

  return (
    <div className={`hg-msg-pics${alone ? ' hg-msg-pics-alone' : ''}`}>
      {pictures.map((p) => {
        const src = urlOf(p.storage_path)
        return (
          <button
            key={p.id}
            type="button"
            className="hg-msg-pic"
            aria-label={t('vinnubord.panel.files.open', { name: p.name })}
            title={p.name}
            onClick={() => void open(p)}
          >
            {src && <img src={src} alt="" loading="lazy" onError={() => staleUrl(p.storage_path)} />}
          </button>
        )
      })}
      {error && (
        <p className="hg-pn-error" role="alert">
          {error}
        </p>
      )}
      {pictures
        .filter((p) => links[p.id])
        .map((p) => (
          <a key={p.id} className="hg-file-link" href={links[p.id]} target="_blank" rel="noopener noreferrer">
            {t('vinnubord.panel.files.openLink', { name: p.name })}
          </a>
        ))}
    </div>
  )
}
