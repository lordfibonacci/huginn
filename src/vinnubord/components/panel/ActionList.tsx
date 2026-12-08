import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStampShort } from '../../../shared/lib/dateUtils'
import { useOptimisticToggle } from '../../hooks/useOptimisticToggle'
import { actionParts, answerView, answerWords, groupActions } from '../../lib/actions'
import { markActionDone } from '../../lib/api'
import { actionRowFresh } from '../../lib/reads'
import { isBack, snoozeDay } from '../../lib/snooze'
import { askOf, replyOf, serviceIdOf, threadsByAction } from '../../lib/thread'
import type { Action, Comment, Participant } from '../../lib/types'

type Props = {
  actions: Action[]
  comments: Comment[]
  participants: Participant[]
  today: string
  fresh: (createdAt: string | null, author: string | null) => boolean
  onRead: (actionId: string) => void
}

type Group = 'active' | 'snoozed' | 'closed'

// Actions on an item as short rows: the active ones, then the snoozed ones and the
// closed ones folded away. A check action keeps its check box at the front; a click
// anywhere else on the row opens the reader. Active actions someone else added or
// changed, or wrote a message on, since the viewer last opened the item are marked
// new. An action waiting on Claude shows the Spurt chip in place of its kind, and
// an answer from Claude shows as a mark in the meta line.
export function ActionList({ actions, comments, participants, today, fresh, onRead }: Props) {
  const { t } = useTranslation()
  const groups = groupActions(actions, today)
  const threads = useMemo(() => threadsByAction(comments), [comments])
  const serviceId = useMemo(() => serviceIdOf(participants), [participants])
  const byId = (id: string | null) => participants.find((p) => p.user_id === id) ?? null
  const row = (group: Group) => (a: Action) => {
    const thread = threads.get(a.id) ?? []
    return (
      <ActionRow
        key={a.id}
        action={a}
        group={group}
        today={today}
        owner={byId(a.owner)}
        closer={byId(a.done_by)}
        isNew={group === 'active' && actionRowFresh(a, thread, fresh)}
        asked={askOf(a, thread, serviceId).length > 0}
        reply={replyOf(a, thread, serviceId)}
        onRead={onRead}
      />
    )
  }
  return (
    <>
      {groups.active.length > 0 && <ul className="hg-pn-list">{groups.active.map(row('active'))}</ul>}
      {groups.snoozed.length > 0 && (
        <details className="hg-details">
          <summary>{t('vinnubord.panel.act.snoozedCount', { count: groups.snoozed.length })}</summary>
          <ul className="hg-pn-list">{groups.snoozed.map(row('snoozed'))}</ul>
        </details>
      )}
      {groups.closed.length > 0 && (
        <details className="hg-details">
          <summary>{t('vinnubord.panel.actionsDone', { count: groups.closed.length })}</summary>
          <ul className="hg-pn-list">{groups.closed.map(row('closed'))}</ul>
        </details>
      )}
    </>
  )
}

type RowProps = {
  action: Action
  group: Group
  today: string
  owner: Participant | null
  closer: Participant | null
  isNew: boolean
  asked: boolean
  reply: Comment | null
  onRead: (actionId: string) => void
}

// The done state of a check action, saved with markActionDone: shared by the rows of
// a card and the lines of the mine list.
export function useActionDone(action: Action) {
  return useOptimisticToggle(action.done_at !== null, (next) => markActionDone(action.id, next))
}

type CheckProps = { title: string; done: boolean; busy: boolean; onToggle: () => void }

// The check box at the front of a check action's row. The label gives the 22 px box
// a 44 px target, so a near miss on a phone does not open the reader instead.
export function ActionCheck({ title, done, busy, onToggle }: CheckProps) {
  const { t } = useTranslation()
  return (
    <label className="hg-act-check">
      <input
        type="checkbox"
        checked={done}
        disabled={busy}
        onChange={onToggle}
        aria-label={t('vinnubord.panel.actionDone', { body: title })}
      />
    </label>
  )
}

function ActionRow({ action, group, today, owner, closer, isNew, asked, reply, onRead }: RowProps) {
  const { t } = useTranslation()
  const { checked: done, busy, error, toggle } = useActionDone(action)
  const parts = actionParts(action)
  const cancelled = action.cancelled
  const quiet = group !== 'active'
  return (
    <li className={`hg-act${quiet ? ' hg-act-quiet' : ''}${cancelled ? ' hg-act-cancelled' : ''}${isNew ? ' hg-fresh' : ''}`}>
      <div className="hg-act-row">
        {action.kind === 'check' && !cancelled && (
          <ActionCheck title={parts.title} done={done} busy={busy} onToggle={() => void toggle()} />
        )}
        <button
          type="button"
          className="hg-act-open"
          onClick={() => onRead(action.id)}
          aria-label={t('vinnubord.panel.act.open', { title: parts.title })}
        >
          <span className="hg-av" title={owner?.display_name}>
            {owner?.short ?? '?'}
          </span>
          <span className="hg-act-main">
            <div className="hg-act-title">{parts.title}</div>
            <div className="hg-act-meta">
              <RowMeta action={action} group={group} today={today} closer={closer ?? owner} isNew={isNew} asked={asked} reply={reply} />
            </div>
          </span>
          {!quiet &&
            (asked ? (
              <span className="hg-kind hg-kind-asked">{t('vinnubord.panel.act.askedChip')}</span>
            ) : (
              <span className={`hg-kind hg-kind-${action.kind}`}>{t(`vinnubord.panel.act.kind.${action.kind}`)}</span>
            ))}
        </button>
      </div>
      {error && (
        <p className="hg-pn-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

type MetaProps = {
  action: Action
  group: Group
  today: string
  closer: Participant | null
  isNew: boolean
  asked: boolean
  reply: Comment | null
}

// The line under the title. Active: new, when it was added, "Komið aftur" for two days
// after a snooze ran out, and when Claude answered. Snoozed: the day it comes back, the
// reason, then the asked or answered mark. Closed: the
// answer, its note, who closed it and when.
function RowMeta({ action, group, today, closer, isNew, asked, reply }: MetaProps) {
  const { t } = useTranslation()
  const repliedWhen = reply?.created_at ? formatStampShort(reply.created_at) : null
  if (group === 'snoozed') {
    const reason = action.snooze_reason?.trim() ?? ''
    return (
      <>
        <span className="hg-back-day">{t('vinnubord.panel.act.backOn', { day: snoozeDay(action.snoozed_until as string) })}</span>
        {reason !== '' && ` · ${reason}`}
        {asked && ` · ${t('vinnubord.panel.act.askedChip')}`}
        {repliedWhen && ` · ${t('vinnubord.panel.act.replied', { when: repliedWhen })}`}
      </>
    )
  }
  if (group === 'closed') {
    const view = answerView(action)
    if (view === null) return null
    const { answer, note } = answerWords(view, t)
    return (
      <>
        <span className={`hg-ans-${view.tone}`}>{answer}</span>
        {note !== '' && `, ${note}`}
        {` · ${closer?.short ?? '?'}`}
        {action.done_at ? `, ${formatStampShort(action.done_at)}` : ''}
      </>
    )
  }
  return (
    <>
      {isNew && <span className="hg-fresh-mark">{t('vinnubord.panel.fresh')} · </span>}
      {action.created_at ? formatStampShort(action.created_at) : ''}
      {isBack(action.snoozed_until, today) && (
        <>
          {' · '}
          <span className="hg-back-day">{t('vinnubord.panel.act.isBack')}</span>
        </>
      )}
      {repliedWhen && (
        <>
          {' · '}
          <span className="hg-back-day">{t('vinnubord.panel.act.replied', { when: repliedWhen })}</span>
        </>
      )}
    </>
  )
}
