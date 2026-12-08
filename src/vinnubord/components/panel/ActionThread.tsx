import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDay, formatTime } from '../../../shared/lib/dateUtils'
import { useComposePictures } from '../../hooks/useComposePictures'
import { addActionComment } from '../../lib/api'
import { linkParts, threadRows } from '../../lib/chat'
import { serviceIdOf, THREAD_MAX } from '../../lib/thread'
import { picturesByComment } from '../../lib/files'
import type { Action, Comment, FileRow, Item, Participant } from '../../lib/types'
import { PictureButton, PictureTray } from './ComposePictures'
import { MessagePictures } from './MessagePictures'

type Props = {
  action: Action
  item: Item
  thread: Comment[] // the messages of the action, in time order
  participants: Participant[]
  viewerId: string
  waiting: boolean // the action waits on Claude now
  files: FileRow[] // every file row on the board; the pictures of each message are picked here
}

// Plain text with http and https addresses as links (linkParts). Nothing else
// is read as markup, React escapes the rest.
function linkify(body: string): ReactNode[] {
  return linkParts(body).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  )
}

// The chat of one action, at the end of the reader's body: its messages and,
// while the action is open, a field to ask Claude or save a note. The draft is
// this component's own state, so a realtime refetch keeps it. A sent message
// shows when the write announces its row, and the load confirms it; nothing is
// added here by hand.
export function ActionThread({ action, item, thread, participants, viewerId, waiting, files }: Props) {
  const { t } = useTranslation()
  const compose = useComposePictures()
  const [draft, setDraft] = useState('')
  const composeRef = useRef<HTMLDivElement | null>(null)
  const pics = useMemo(() => picturesByComment(files), [files])
  // A message with neither text nor picture makes no row, so no day header either.
  const drawnThread = useMemo(() => thread.filter((c) => c.body.trim() !== '' || pics.has(c.id)), [thread, pics])
  const rows = useMemo(() => threadRows(drawnThread, participants, viewerId), [drawnThread, participants, viewerId])
  // Without a service user nobody could answer a question, and the action
  // would leave its owner's list for good, so only the note is offered.
  const canAsk = serviceIdOf(participants) !== null

  const act = (key: string) => t(`vinnubord.panel.act.${key}`)
  const open = action.done_at === null
  const body = draft.trim()
  const canSend = body !== '' || compose.waiting.length > 0

  // On a phone the field sits in the scrolling column; keep it on screen.
  const reveal = () => composeRef.current?.scrollIntoView?.({ block: 'nearest' })

  // The row of a send arrives when the write announces it and pushes the block down:
  // bring it back into view once, for the viewer's own send only.
  const revealOnRow = useRef(false)
  useEffect(() => {
    if (!revealOnRow.current) return
    revealOnRow.current = false
    composeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [drawnThread.length])

  const send = async (asks: boolean) => {
    if (!canSend || compose.busy) return
    const sent = body
    const outcome = await compose.send((pictures) =>
      addActionComment({ projectId: item.project_id, itemId: item.id, actionId: action.id, body: sent, asks, pictures }),
    )
    // 'partly': the message went in without a picture, which still waits above the field
    // with the error. The text was sent either way. Text typed meanwhile stays.
    if (outcome === 'failed') return
    setDraft((d) => (d.trim() === sent ? '' : d))
    revealOnRow.current = true
    reveal()
  }

  if (!open && drawnThread.length === 0) return null

  return (
    <section className="hg-ar-thread">
      <div className="hg-ar-label">{act('threadHead')}</div>
      {rows.length > 0 && (
        <div className="hg-chat">
          {rows.map((row) => {
            if (row.type === 'day') {
              return (
                <div key={row.key} className="hg-chat-day">
                  {formatDay(row.at)}
                </div>
              )
            }
            if (row.type !== 'message') return null
            const mine = pics.get(row.id) ?? []
            const hasText = row.body.trim() !== ''
            // A message with neither text nor picture is not drawn: on another viewer's board
            // the message can arrive a moment before the rows of its pictures.
            if (!hasText && mine.length === 0) return null
            const time = row.at ? formatTime(row.at) : ''
            return (
              <div key={row.key} className={`hg-msg hg-msg-${row.who}`}>
                <div className="hg-msg-body">
                  {hasText && linkify(row.body)}
                  <MessagePictures pictures={mine} alone={!hasText} />
                </div>
                <div className="hg-msg-who">
                  {row.who === 'me' ? t('vinnubord.chat.you') : row.name}
                  {time ? `, ${time}` : ''}
                  {row.asks && <span className="hg-kind hg-kind-text">{act('threadQuestion')}</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {open && (
        <div ref={composeRef} className="hg-ar-compose">
          {compose.error && (
            <p className="hg-pn-error" role="alert">
              {compose.error}
            </p>
          )}
          <PictureTray waiting={compose.waiting} busy={compose.busy} onRemove={compose.remove} />
          {/* Enter is a new line; only the buttons send. */}
          <textarea
            value={draft}
            rows={2}
            maxLength={THREAD_MAX}
            placeholder={act('threadPlaceholder')}
            aria-label={act('threadPlaceholder')}
            disabled={compose.busy}
            onPaste={compose.onPaste}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={reveal}
          />
          <div className="hg-ar-btns">
            {canAsk && (
              <button
                type="button"
                className="hg-btn hg-btn-primary"
                disabled={compose.busy || !canSend}
                onClick={() => void send(true)}
              >
                {act('threadAsk')}
              </button>
            )}
            <button type="button" className="hg-btn" disabled={compose.busy || !canSend} onClick={() => void send(false)}>
              {act('threadNote')}
            </button>
            <span className="hg-ar-spacer" />
            <PictureButton busy={compose.busy} onPick={(files) => compose.add(files, false)} />
          </div>
          <p className="hg-ar-help">{act(canAsk ? 'threadHelp' : 'threadHelpNote')}</p>
          {waiting && <p className="hg-ar-asked">{act('threadAsked')}</p>}
        </div>
      )}
    </section>
  )
}
