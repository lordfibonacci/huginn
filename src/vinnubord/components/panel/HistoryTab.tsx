import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStamp } from '../../../shared/lib/dateUtils'
import type { ItemEventsState } from '../../hooks/useItemEvents'
import { HISTORY_PAGE, commentLine, describeEvent, historyWindow, itemHistory, type HistoryEntry } from '../../lib/history'
import { serviceIdOf } from '../../lib/thread'
import type { Action, Comment, Event, Participant } from '../../lib/types'

type Props = {
  itemId: string
  events: Event[]
  state: ItemEventsState
  onRetry: () => void
  comments: Comment[]
  actions: Action[]
  participants: Participant[]
  fresh: (createdAt: string | null, author: string | null) => boolean
}

// "Saga": events and comments of the item together, newest first, each with
// the actor's short name. The newest HISTORY_PAGE entries show at first and
// "Sjá fleiri" adds HISTORY_PAGE older ones per press; ItemPanel is keyed by the
// item, so another card starts over. Entries by someone else since the viewer
// last opened the item are marked new. events is the card's whole history (its
// own read merged with the board's list); while that read runs, and after it
// failed, it is what the board has.
export function HistoryTab({ itemId, events, state, onRetry, comments, actions, participants, fresh }: Props) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(HISTORY_PAGE)
  const entries = itemHistory(events, comments, itemId)
  const { visible, rest } = historyWindow(entries, shown)
  // After a failed read the board's events still show, under one line that says so.
  const partial = state === 'failed' && (
    <p className="hg-pn-meta">
      {t('vinnubord.history.partial')}
      <button type="button" className="hg-btn" onClick={onRetry}>
        {t('vinnubord.board.retry')}
      </button>
    </p>
  )
  if (entries.length === 0) {
    if (state === 'failed') return partial
    // An old card can have nothing among the board's events: not empty, still loading.
    return <p className="hg-pn-muted">{t(state === 'loading' ? 'vinnubord.loading' : 'vinnubord.panel.history.empty')}</p>
  }
  const who = (id: string | null) => participants.find((p) => p.user_id === id) ?? null
  const nameOf = (id: string | null) => who(id)?.display_name ?? '?'
  const serviceId = serviceIdOf(participants)

  return (
    <>
      {partial}
      <ol className="hg-history">
        {visible.map((entry) => {
          const actor = who(entry.actor)
          const isNew = fresh(entry.at, entry.actor)
          return (
            <li key={`${entry.type}:${entry.id}`} className={`hg-hist hg-hist-${entry.type}${isNew ? ' hg-fresh' : ''}`}>
              <span className="hg-av" title={actor?.display_name}>
                {actor?.short ?? '?'}
              </span>
              <div className="hg-hist-main">
                <p className="hg-hist-line">
                  <b>{actor?.display_name ?? t('vinnubord.history.someone')}</b> {lineOf(entry, nameOf, actions, serviceId, t)}
                  {isNew && (
                    <>
                      {' '}
                      <span className="hg-fresh-mark">{t('vinnubord.panel.fresh')}</span>
                    </>
                  )}
                  {entry.at && <span className="hg-hist-when"> {formatStamp(entry.at)}</span>}
                </p>
                {entry.type === 'comment' && entry.comment.body.trim() !== '' && <p className="hg-hist-comment">{entry.comment.body}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      {rest > 0 && (
        <button type="button" className="hg-btn hg-hist-more" onClick={() => setShown((n) => n + HISTORY_PAGE)}>
          {t('vinnubord.history.more', { count: rest })}
        </button>
      )}
    </>
  )
}

type T = (key: string, params?: Record<string, unknown>) => string

function lineOf(
  entry: HistoryEntry,
  nameOf: (id: string | null) => string,
  actions: Action[],
  serviceId: string | null,
  t: T,
): string {
  if (entry.type === 'comment') {
    const line = commentLine(entry.comment, actions, serviceId)
    return t(`vinnubord.history.${line.key}`, line.params)
  }
  const line = describeEvent(entry.event, nameOf)
  if (line.key === 'itemUpdated') {
    const fields = line.fields.map((f) => t(`vinnubord.history.fields.${f}`, { defaultValue: f })).join(', ')
    return t('vinnubord.history.itemUpdated', { fields })
  }
  if (line.key === 'actionUpdated') {
    const fields = line.fields.map((f) => t(`vinnubord.history.actionFields.${f}`, { defaultValue: f })).join(', ')
    return t('vinnubord.history.actionUpdated', { fields })
  }
  return t(`vinnubord.history.${line.key}`, line.params)
}
