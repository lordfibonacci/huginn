import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useComposePictures } from '../../hooks/useComposePictures'
import type { PictureInput } from '../../lib/api'
import { PictureButton, PictureTray } from './ComposePictures'

type Props = {
  onSend: (body: string, pictures: PictureInput[]) => Promise<void>
  // Called after a send went through, the item panel uses it to show the chat.
  onSent?: () => void
  // The chat of a card takes pictures; a module comment does not.
  pictures?: boolean
}

// Comment field at the bottom of a panel. The draft is this component's own
// state, never derived from board data, so a realtime refetch keeps it.
// With a fine pointer Enter sends and Shift and Enter is a new line; on touch
// Enter is a new line and the button sends. Ctrl or Cmd and Enter send on both.
export function CommentBox({ onSend, onSent, pictures }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState('')
  const [fine] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches,
  )
  const compose = useComposePictures()
  const body = draft.trim()
  const canSend = body !== '' || compose.waiting.length > 0

  const send = async () => {
    if (!canSend || compose.busy) return
    const sent = body
    const outcome = await compose.send((sending) => onSend(sent, sending))
    // 'partly' counts as sent: the text went in, the picture that did not still waits.
    if (outcome === 'failed') return
    setDraft((d) => (d.trim() === sent ? '' : d))
    onSent?.()
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void send()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    if (e.ctrlKey || e.metaKey || (fine && !e.shiftKey)) {
      e.preventDefault()
      void send()
    }
  }

  const hint = t(fine ? 'vinnubord.panel.comment.hintFine' : 'vinnubord.panel.comment.hintCoarse')

  return (
    <form className="hg-compose" onSubmit={onSubmit}>
      {compose.error && (
        <p className="hg-pn-error" role="alert">
          {compose.error}
        </p>
      )}
      {pictures && <PictureTray waiting={compose.waiting} busy={compose.busy} onRemove={compose.remove} />}
      <div className="hg-compose-row">
        {pictures && <PictureButton busy={compose.busy} onPick={(files) => compose.add(files, false)} />}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={pictures ? compose.onPaste : undefined}
          placeholder={t('vinnubord.panel.comment.placeholder')}
          aria-label={t('vinnubord.panel.comment.placeholder')}
          title={hint}
          rows={1}
        />
        <button type="submit" className="hg-btn hg-btn-primary" disabled={!canSend || compose.busy}>
          {t('vinnubord.panel.comment.send')}
        </button>
      </div>
    </form>
  )
}
