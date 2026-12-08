import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDay, formatTime } from '../../../shared/lib/dateUtils'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { addActionComment } from '../../lib/api'
import { linkParts, threadRows } from '../../lib/chat'
import { serviceIdOf, THREAD_MAX } from '../../lib/thread'
import type { Action, Comment, Item, Participant } from '../../lib/types'

type Props = {
  action: Action
  item: Item
  thread: Comment[] // the messages of the action, in time order
  participants: Participant[]
  viewerId: string
  waiting: boolean // the action waits on Claude now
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
export function ActionThread({ action, item, thread, participants, viewerId, waiting }: Props) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  const [draft, setDraft] = useState('')
  const composeRef = useRef<HTMLDivElement | null>(null)
  const rows = useMemo(() => threadRows(thread, participants, viewerId), [thread, participants, viewerId])
  // Without a service user nobody could answer a question, and the action
  // would leave its owner's list for good, so only the note is offered.
  const canAsk = serviceIdOf(participants) !== null

  const act = (key: string) => t(`vinnubord.panel.act.${key}`)
  const open = action.done_at === null
  const body = draft.trim()

  // On a phone the field sits in the scrolling column; keep it on screen.
  const reveal = () => composeRef.current?.scrollIntoView?.({ block: 'nearest' })

  // The row of a send arrives when the write announces it and pushes the block down:
  // bring it back into view once, for the viewer's own send only.
  const revealOnRow = useRef(false)
  useEffect(() => {
    if (!revealOnRow.current) return
    revealOnRow.current = false
    composeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [thread.length])

  const send = async (asks: boolean) => {
    if (!body || busy) return
    const sent = body
    const ok = await run(() =>
      addActionComment({ projectId: item.project_id, itemId: item.id, actionId: action.id, body: sent, asks }),
    )
    // Clear only what was sent: text typed while it was on the way stays.
    if (ok) {
      setDraft((d) => (d.trim() === sent ? '' : d))
      revealOnRow.current = true
      reveal()
    }
  }

  if (!open && thread.length === 0) return null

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
            const time = row.at ? formatTime(row.at) : ''
            return (
              <div key={row.key} className={`hg-msg hg-msg-${row.who}`}>
                <div className="hg-msg-body">{linkify(row.body)}</div>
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
          {error && (
            <p className="hg-pn-error" role="alert">
              {error}
            </p>
          )}
          {/* Enter is a new line; only the buttons send. */}
          <textarea
            value={draft}
            rows={2}
            maxLength={THREAD_MAX}
            placeholder={act('threadPlaceholder')}
            aria-label={act('threadPlaceholder')}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={reveal}
          />
          <div className="hg-ar-btns">
            {canAsk && (
              <button
                type="button"
                className="hg-btn hg-btn-primary"
                disabled={busy || body === ''}
                onClick={() => void send(true)}
              >
                {act('threadAsk')}
              </button>
            )}
            <button type="button" className="hg-btn" disabled={busy || body === ''} onClick={() => void send(false)}>
              {act('threadNote')}
            </button>
          </div>
          <p className="hg-ar-help">{act(canAsk ? 'threadHelp' : 'threadHelpNote')}</p>
          {waiting && <p className="hg-ar-asked">{act('threadAsked')}</p>}
        </div>
      )}
    </section>
  )
}
