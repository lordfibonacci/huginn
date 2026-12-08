import { Fragment, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStamp, formatStampShort } from '../../../shared/lib/dateUtils'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { actionParts, answerView, answerWords, paragraphs } from '../../lib/actions'
import { answerDraft, editStage, endsEdit, moveTargets } from '../../lib/actionEdit'
import { answerAction, changeAnswer, markActionDone, moveAction, snoozeAction, wakeAction, wakeItem } from '../../lib/api'
import { linkParts } from '../../lib/chat'
import { readerSnooze, snoozeDay } from '../../lib/snooze'
import { askOf, serviceIdOf, threadsByAction } from '../../lib/thread'
import type { Action, Comment, FileRow, Item, Participant } from '../../lib/types'
import { CopyButton } from '../CopyButton'
import { ActionThread } from './ActionThread'
import { MoveMenu } from './MoveMenu'
import { SnoozeMenu } from './SnoozeMenu'

type Props = {
  action: Action
  item: Item
  participants: Participant[]
  comments: Comment[] // every comment on the board; the action's thread is picked here
  files: FileRow[] // every file row on the board; the pictures of the thread are picked in ActionThread
  viewerId: string
  today: string
  sequence: string[] // ids of the actions "Næsta handtak" walks, in order
  onGo: (actionId: string) => void
  onBack: () => void
  onOpenItem: (() => void) | null // null on the card itself; plan C passes a function
  backLabel?: string // defaults to act.back; plan C passes act.toList
}

// Paragraphs with their links; line breaks inside a paragraph are kept. The question
// reader uses it too.
export function Text({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((p, i) => (
        <p key={i}>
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
export function ActionReader({ action, item, participants, comments, files, viewerId, today, sequence, onGo, onBack, onOpenItem, backLabel }: Props) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')
  const [text, setText] = useState('')
  // A sent answer keeps the controls locked until the action shows closed, so the empty
  // form is never live in between. The write announces its row, so that is at once.
  const [sent, setSent] = useState(false)
  // "Breyta svari": the answer form over a closed action, filled with the old answer.
  // Nothing is written until a new answer is sent.
  const [editing, setEditing] = useState(false)
  const [was, setWas] = useState<'yes' | 'no' | null>(null)
  // Set once the reopen write of a changed answer has landed. The database has then
  // cleared the old answer, so there is nothing left to go back to: the edit form ends
  // and the ordinary open form takes over, keeping the typed text.
  const [reopened, setReopened] = useState(false)

  const act = (key: string, opts?: Record<string, unknown>) => t(`vinnubord.panel.act.${key}`, opts)
  const byId = (id: string | null) => participants.find((p) => p.user_id === id) ?? null
  const parts = actionParts(action)
  const writer = byId(action.created_by)
  const author = writer ? (writer.is_service ? 'Claude' : writer.display_name) : null
  const editorShort = byId(action.updated_by)?.short ?? '?'
  const back = backLabel ?? act('back')

  const closed = action.done_at !== null || action.cancelled
  // The edit form stands only over a row that reads closed (editStage): a row that reads
  // open has no old answer left to go back to, whoever opened it.
  const stage = editStage(editing, reopened, action)
  const editForm = stage === 'form'
  const serviceId = serviceIdOf(participants)
  const thread = useMemo(() => threadsByAction(comments).get(action.id) ?? [], [comments, action.id])
  const waiting = askOf(action, thread, serviceId).length > 0
  // The card's own snooze wins over the action's (spec 6), in the bar and the answer area.
  const snooze = readerSnooze(action, item, today)
  const index = sequence.indexOf(action.id)
  const where = closed
    ? act('closedState')
    : waiting
      ? act('askedState')
      : snooze
        ? snooze.waitsFor
          ? act('waitState', { who: snooze.waitsFor, day: snoozeDay(snooze.until) })
          : act('snoozedState', { day: snoozeDay(snooze.until) })
        : index !== -1
          ? act('position', { index: index + 1, total: sequence.length })
          : ''

  // Whenever the action turns closed or open again the lock lifts and the fields clear,
  // except under the edit form, whose text must survive the reopen between its two writes.
  useEffect(() => {
    setSent(false)
    if (editing) return
    setNote('')
    setNoteOpen(false)
    setText('')
  }, [closed])
  const locked = busy || sent

  const clearFields = () => {
    setNote('')
    setNoteOpen(false)
    setText('')
  }
  const startEdit = () => {
    const draft = answerDraft(action)
    setText(draft.text)
    setNote(draft.note)
    setNoteOpen(draft.noteOpen)
    setWas(draft.was)
    setSent(false)
    setReopened(false)
    setEditing(true)
  }
  const cancelEdit = () => {
    setEditing(false)
    setReopened(false)
    clearFields()
  }
  // A changed answer whose writes are done over a row that reads closed is over (endsEdit):
  // the closed view shows the true answer, and a plain send would only be refused. On a
  // normal success the send's own cancelEdit below does the same, so either runs first.
  useEffect(() => {
    if (endsEdit(editing, reopened, busy, action)) cancelEdit()
  }, [editing, reopened, busy, closed])
  // The edit form takes the two writes. Once the reopen has landed here (a failed second
  // write), or the row reads open, the ordinary form takes the plain answer. Each write
  // announces its row, and the load confirms it.
  const answer = (value: { answer?: 'yes' | 'no'; text?: string }) =>
    void run(() =>
      editForm ? changeAnswer(action.id, value, () => setReopened(true)) : answerAction(action.id, value),
    ).then((ok) => {
      if (!ok) return
      setSent(true)
      if (editing) cancelEdit()
    })

  // The edit goes on but its form has ended: the reopen landed here and the row still
  // reads closed until the second write answers, or the row reads open. Neither the
  // closed view nor the snooze area of a snoozed card may hide the typed text, which a
  // plain send must be able to finish.
  const reopenedHere = stage === 'open'
  let answerArea
  if (closed && !editForm && !reopenedHere) {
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
          <div className="hg-ar-closed">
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
          {!action.cancelled &&
            (action.kind === 'check' ? (
              <button
                type="button"
                className="hg-btn hg-btn-ghost"
                disabled={busy}
                onClick={() => void run(() => markActionDone(action.id, false))}
              >
                {act('reopen')}
              </button>
            ) : (
              <button type="button" className="hg-btn hg-btn-ghost" disabled={busy} onClick={startEdit}>
                {act('change')}
              </button>
            ))}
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
  } else if (snooze && !editForm && !reopenedHere) {
    const onAction = snooze.on === 'action'
    const reason = snooze.reason?.trim() ?? ''
    answerArea = (
      <>
        <div className="hg-ar-label">{act('snoozedHead')}</div>
        <div className="hg-ar-btns">
          <span className="hg-ar-when">
            <span className="hg-back-day">{act('backOn', { day: snoozeDay(snooze.until) })}</span>
            {reason !== '' && `, ${reason}`}
          </span>
          <span className="hg-ar-spacer" />
          <button
            type="button"
            className="hg-btn"
            disabled={locked}
            onClick={() => void run(() => (onAction ? wakeAction(action.id) : wakeItem(item.id)))}
          >
            {onAction ? act('wake') : act('wakeItem')}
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
              disabled={locked}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          ) : (
            <button type="button" className="hg-ar-note-toggle" disabled={locked} onClick={() => setNoteOpen(true)}>
              {act('addNote')}
            </button>
          ))}
        {action.kind === 'text' && (
          <textarea
            value={text}
            maxLength={4000}
            placeholder={act('textPlaceholder')}
            aria-label={act('textPlaceholder')}
            disabled={locked}
            onChange={(e) => setText(e.target.value)}
          />
        )}
        {editForm && was && <p className="hg-ar-when">{act('answerWas', { answer: act(was) })}</p>}
        <div className="hg-ar-btns">
          {action.kind === 'yesno' && (
            <>
              <button type="button" className="hg-btn hg-btn-big" disabled={locked} onClick={() => answer({ answer: 'yes', text: note })}>
                {act('yes')}
              </button>
              <button type="button" className="hg-btn hg-btn-big" disabled={locked} onClick={() => answer({ answer: 'no', text: note })}>
                {act('no')}
              </button>
            </>
          )}
          {action.kind === 'text' && (
            <button
              type="button"
              className="hg-btn hg-btn-primary hg-btn-big"
              disabled={locked || text.trim() === ''}
              onClick={() => text.trim() !== '' && answer({ text })}
            >
              {act('send')}
            </button>
          )}
          {action.kind === 'check' && (
            <button type="button" className="hg-btn hg-btn-primary hg-btn-big" disabled={locked} onClick={() => answer({})}>
              {act('done')}
            </button>
          )}
          <span className="hg-ar-spacer" />
          {editForm ? (
            <button type="button" className="hg-btn hg-btn-ghost" disabled={busy} onClick={cancelEdit}>
              {act('cancelEdit')}
            </button>
          ) : (
            <span className="hg-ar-menus">
              <SnoozeMenu
                up
                group={`reader-${action.id}`}
                today={today}
                label={act('snooze')}
                busy={locked}
                onPick={(until, reason) => void run(() => snoozeAction(action.id, until, reason)).then((ok) => ok && onBack())}
              />
              <MoveMenu
                group={`reader-${action.id}`}
                label={act('moveTo')}
                busy={locked}
                people={moveTargets(participants, action.owner)}
                onPick={(owner) => void run(() => moveAction(action.id, owner)).then((ok) => ok && onBack())}
              />
            </span>
          )}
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
          <span>
            {author
              ? act('wrote', { name: author, when: action.created_at ? formatStampShort(action.created_at) : '' })
              : act('wroteAnon', { when: action.created_at ? formatStampShort(action.created_at) : '' })}
          </span>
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
        <ActionThread action={action} item={item} thread={thread} participants={participants} viewerId={viewerId} waiting={waiting} files={files} />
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
