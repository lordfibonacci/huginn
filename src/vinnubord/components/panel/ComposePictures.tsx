import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { WaitingPicture } from '../../hooks/useComposePictures'
import { PICTURE_ACCEPT } from '../../lib/pictures'

type TrayProps = { waiting: WaitingPicture[]; busy: boolean; onRemove: (id: string) => void }

// The pictures that wait for the send, above a chat field: one thumbnail each, with a
// button that takes it away. Nothing is drawn when none wait.
export function PictureTray({ waiting, busy, onRemove }: TrayProps) {
  const { t } = useTranslation()
  if (waiting.length === 0) return null
  return (
    <ul className="hg-pic-tray">
      {waiting.map((p) => (
        <li key={p.id} className="hg-pic-wait">
          <img src={p.url} alt={p.name} />
          <button
            type="button"
            className="hg-pic-remove"
            disabled={busy}
            aria-label={t('vinnubord.chat.pictureRemove', { name: p.name })}
            title={t('vinnubord.chat.pictureRemove', { name: p.name })}
            onClick={() => onRemove(p.id)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  )
}

type ButtonProps = { busy: boolean; onPick: (files: File[]) => void }

// The small picture button beside a chat field, the way in on a phone. Its hidden input
// takes PNG, JPEG, WebP and GIF, several at once; the rules refuse the rest.
export function PictureButton({ busy, onPick }: ButtonProps) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className="hg-pic-btn"
        disabled={busy}
        aria-label={t('vinnubord.chat.pictureAdd')}
        title={t('vinnubord.chat.pictureAdd')}
        onClick={() => input.current?.click()}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <circle cx="5.6" cy="6.4" r="1.1" />
          <path d="M2.5 11.5l3.4-3.3 2.4 2.2 2.2-2 3 2.9" />
        </svg>
      </button>
      <input
        ref={input}
        type="file"
        accept={PICTURE_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          onPick(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
    </>
  )
}
