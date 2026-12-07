import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStamp, formatStampShort } from '../../../shared/lib/dateUtils'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { actionParts, answerView, answerWords, paragraphs } from '../../lib/actions'
import { answerAction, markActionDone, snoozeAction, wakeAction, wakeItem } from '../../lib/api'
import { linkParts } from '../../lib/chat'
import { isSnoozed, snoozeDay } from '../../lib/snooze'
import type { Action, Item, Participant } from '../../lib/types'
import { CopyButton } from '../CopyButton'
import { SnoozeMenu } from './SnoozeMenu'

type Props = {
  action: Action
  item: Item
  participants: Participant[]
  today: string
  sequence: string[] // ids of the actions "Næsta handtak" walks, in order
  onGo: (actionId: string) => void
  onBack: () => void
  onOpenItem: (() => void) | null // null on the card itself; plan C passes a function
  backLabel?: string // defaults to act.back; plan C passes act.toList
}

// Paragraphs with their links; line breaks inside a paragraph are kept.
function Text({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((p, i) => (
        <p key={i} style={{ whiteSpace: 'pre-line' }}>
          {linkParts(p).map((part, j) =>
            part.href ? (
              <a key={j} href={part.href} target="_blank" rel="noreferrer">
                {part.text}
              </a>
            ) : (
              <Fragment key={j}>{part.text}</Fragment>
            ),
          )}
        </p>
      ))}
    </>
  )
}

// One action, read, answered and snoozed. It takes the panel's place like the file
// reader. The action is looked up live by the parent, so an answer, a snooze or a
// cancel by someone else shows here on the next refetch.
export function ActionReader({ action, item, participants, today, sequence, onGo, onBack, onOpenItem, backLabel }: Props) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')
  const [text, setText] = useState('')

  const act = (key: string, opts?: Record<string, unknown>) => t(`vinnubord.panel.act.${key}`, opts)
  const byId = (id: string | null) => participants.find((p) => p.user_id === id) ?? null
  const parts = actionParts(action)
  const writer = byId(action.created_by)
  const author = writer ? (writer.is_service ? 'Claude' : writer.display_name) : '?'
  const editorShort = byId(action.updated_by)?.short ?? '?'
  const back = backLabel ?? act('back')

  const closed = action.done_at !== null || action.cancelled
  const snoozed = !closed && isSnoozed(action.snoozed_until, today)
  const itemSnoozed = !closed && !snoozed && isSnoozed(item.snoozed_until, today)
  const index = sequence.indexOf(action.id)
  const where = closed
    ? act('closedState')
    : snoozed
      ? act('snoozedState', { day: snoozeDay(action.snoozed_until as string) })
      : index !== -1
        ? act('position', { index: index + 1, total: sequence.length })
        : ''

  // An answer clears the fields, so "Breyta svari" opens the action with them empty.
  const answer = (value: { answer?: 'yes' | 'no'; text?: string }) =>
    void run(() => answerAction(action.id, value)).then((ok) => {
      if (!ok) return
      setNote('')
      setNoteOpen(false)
      setText('')
    })

  let answerArea
  if (closed) {
    const view = answerView(action)
    const words = view ? answerWords(view, t) : null
    const closer = byId(action.done_by) ?? byId(action.owner)
    const doneBy = byId(action.done_by)
    const reason = action.cancel_reason?.trim() ?? ''
    const next = sequence.find((id) => id !== action.id) ?? null
    answerArea = (
      <>
        <div className="hg-ar-label">{act('theAnswer')}</div>
        <div className="hg-ar-btns">
          <div>
            {words && view && (
              <span className={'hg-ar-result hg-ans-' + view.tone}>
                {words.answer}
                {/* A cancel reason has its own line below. */}
                {words.note !== '' && view.tone !== 'cancelled' && `, ${words.note}`}
              </span>
            )}{' '}
            <span className="hg-ar-when">
              {act('by', { name: closer?.display_name ?? '?', when: action.done_at ? formatStamp(action.done_at) : '' })}
            </span>
            {action.cancelled && reason !== '' && (
              <p className="hg-ar-when">{t('vinnubord.panel.actionCancelReason', { reason })}</p>
            )}
            {action.handled_at && !doneBy?.is_service && <p className="hg-ar-when">{act('handled')}</p>}
          </div>
          <span className="hg-ar-spacer" />
          {!action.cancelled && (
            <button
              type="button"
              className="hg-btn hg-btn-ghost"
              disabled={busy}
              onClick={() => void run(() => markActionDone(action.id, false))}
            >
              {act('change')}
            </button>
          )}
          {next ? (
            <button type="button" className="hg-btn hg-btn-primary" onClick={() => onGo(next)}>
              {act('next')}
            </button>
          ) : (
            <button type="button" className="hg-btn hg-btn-primary" onClick={onBack}>
              {back}
            </button>
          )}
        </div>
      </>
    )
  } else if (snoozed || itemSnoozed) {
    const until = (snoozed ? action.snoozed_until : item.snoozed_until) as string
    const reason = (snoozed ? action.snooze_reason : item.snooze_reason)?.trim() ?? ''
    answerArea = (
      <>
        <div className="hg-ar-label">{act('snoozedHead')}</div>
        <div className="hg-ar-btns">
          <span className="hg-ar-when">
            <span className="hg-back-day">{act('backOn', { day: snoozeDay(until) })}</span>
            {reason !== '' && `, ${reason}`}
          </span>
          <span className="hg-ar-spacer" />
          <button
            type="button"
            className="hg-btn"
            disabled={busy}
            onClick={() => void run(() => (snoozed ? wakeAction(action.id) : wakeItem(item.id)))}
          >
            {snoozed ? act('wake') : act('wakeItem')}
          </button>
        </div>
      </>
    )
  } else {
    answerArea = (
      <>
        <div className="hg-ar-label">{action.kind === 'check' ? act('doneHead') : act('answerHead')}</div>
        {action.kind === 'yesno' &&
          (noteOpen ? (
            <textarea
              value={note}
              maxLength={2000}
              placeholder={act('notePlaceholder')}
              aria-label={act('notePlaceholder')}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          ) : (
            <button type="button" className="hg-ar-note-toggle" onClick={() => setNoteOpen(true)}>
              {act('addNote')}
            </button>
          ))}
        {action.kind === 'text' && (
          <textarea
            value={text}
            maxLength={4000}
            placeholder={act('textPlaceholder')}
            aria-label={act('textPlaceholder')}
            onChange={(e) => setText(e.target.value)}
          />
        )}
        <div className="hg-ar-btns">
          {action.kind === 'yesno' && (
            <>
              <button type="button" className="hg-btn hg-btn-big" disabled={busy} onClick={() => answer({ answer: 'yes', text: note })}>
                {act('yes')}
              </button>
              <button type="button" className="hg-btn hg-btn-big" disabled={busy} onClick={() => answer({ answer: 'no', text: note })}>
                {act('no')}
              </button>
            </>
          )}
          {action.kind === 'text' && (
            <button
              type="button"
              className="hg-btn hg-btn-primary hg-btn-big"
              disabled={busy || text.trim() === ''}
              onClick={() => text.trim() !== '' && answer({ text })}
            >
              {act('send')}
            </button>
          )}
          {action.kind === 'check' && (
            <button type="button" className="hg-btn hg-btn-primary hg-btn-big" disabled={busy} onClick={() => answer({})}>
              {act('done')}
            </button>
          )}
          <span className="hg-ar-spacer" />
          <SnoozeMenu
            up
            today={today}
            label={act('snooze')}
            busy={busy}
            onPick={(until, reason) => void run(() => snoozeAction(action.id, until, reason)).then((ok) => ok && onBack())}
          />
        </div>
      </>
    )
  }

  return (
    <div className="hg-reader">
      <div className="hg-reader-bar">
        <button type="button" className="hg-btn hg-btn-ghost" onClick={onBack}>
          {back}
        </button>
        <span className="hg-ar-where">{where}</span>
      </div>
      <div className="hg-ar-body hg-pn-body">
        <h3 className="hg-ar-title">{parts.title}</h3>
        <div className="hg-ar-meta">
          <span className={`hg-kind hg-kind-${action.kind}`}>{act(`kind.${action.kind}`)}</span>
          {onOpenItem ? (
            <button type="button" onClick={onOpenItem}>
              {item.title}
            </button>
          ) : (
            <span>{item.title}</span>
          )}
          <span>{act('wrote', { name: author, when: action.created_at ? formatStampShort(action.created_at) : '' })}</span>
          {action.updated_at && (
            <span>{t('vinnubord.panel.actionEdited', { when: formatStamp(action.updated_at), name: editorShort })}</span>
          )}
        </div>
        {parts.body.trim() !== parts.title.trim() && (
          <div className="hg-ar-text">
            <Text text={parts.body} />
          </div>
        )}
        {parts.advice && (
          <>
            <div className="hg-ar-label">{act('advice')}</div>
            <div className="hg-ar-text hg-ar-advice">
              <Text text={parts.advice} />
            </div>
          </>
        )}
        {action.payload && (
          <div className="hg-code">
            <pre>{action.payload}</pre>
            <CopyButton text={action.payload} what={t('vinnubord.panel.copyOf.payload')} />
          </div>
        )}
      </div>
      <div className="hg-ar-answer">
        {error && (
          <p className="hg-pn-error" role="alert">
            {error}
          </p>
        )}
        {answerArea}
      </div>
    </div>
  )
}
