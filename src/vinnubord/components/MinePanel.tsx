import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStampShort } from '../../shared/lib/dateUtils'
import { actionParts, answerView, answerWords } from '../lib/actions'
import { mineDone, mineNow, mineSnoozed, type BoardToday, type MineLine } from '../lib/mine'
import { snoozeDay } from '../lib/snooze'
import type { Action, BoardData, Item } from '../lib/types'
import { ActionReader } from './panel/ActionReader'
import { QuestionReader } from './panel/QuestionReader'

export type MineOpen = { kind: 'action' | 'question'; id: string } | null

type Props = {
  data: BoardData
  viewerId: string
  day: BoardToday
  now: number
  // The action or question open in its reader, or null for the list.
  reading: MineOpen
  onRead: (line: MineOpen) => void
  // Closes the list and opens the card.
  onOpenItem: (itemId: string) => void
}

// The line after this one that opens a reader: the first action or question line
// that is not this one. A card line has no reader and is skipped.
function nextOf(lines: MineLine[], id: string): MineOpen {
  for (const l of lines) {
    if (l.kind === 'action' && l.action.id !== id) return { kind: 'action', id: l.action.id }
    if (l.kind === 'question' && l.question.id !== id) return { kind: 'question', id: l.question.id }
  }
  return null
}

// "Hjá þér núna": every line that waits on the viewer, across all cards, with the
// snoozed and the recently done folded below. A line opens its reader in the panel's
// place; the action and the question are looked up live, so an answer shows here on
// the next refetch and a line whose row or card is gone goes back to the list.
export function MinePanel({ data, viewerId, day, now, reading, onRead, onOpenItem }: Props) {
  const { t } = useTranslation()
  const lines = mineNow(data, viewerId, day.today)
  const later = mineSnoozed(data, viewerId, day.today)
  const done = mineDone(data, viewerId, now)

  const openAction = reading?.kind === 'action' ? (data.actions.find((a) => a.id === reading.id) ?? null) : null
  const openQuestion = reading?.kind === 'question' ? (data.questions.find((q) => q.id === reading.id) ?? null) : null
  const itemOf = (id: string) => data.items.find((i) => i.id === id) ?? null
  const openItem = openAction ? itemOf(openAction.item_id) : openQuestion ? itemOf(openQuestion.item_id) : null
  const gone = reading !== null && openItem === null
  useEffect(() => {
    if (gone) onRead(null)
  }, [gone, onRead])

  if (openAction && openItem) {
    return (
      <ActionReader
        key={openAction.id}
        action={openAction}
        item={openItem}
        participants={data.participants}
        today={day.today}
        sequence={lines.flatMap((l) => (l.kind === 'action' ? [l.action.id] : []))}
        onGo={(id) => onRead({ kind: 'action', id })}
        onBack={() => onRead(null)}
        onOpenItem={() => onOpenItem(openItem.id)}
        backLabel={t('vinnubord.panel.act.toList')}
      />
    )
  }
  if (openQuestion && openItem) {
    const id = openQuestion.id
    return (
      <QuestionReader
        key={id}
        question={openQuestion}
        item={openItem}
        participants={data.participants}
        hasNext={nextOf(lines, id) !== null}
        onNext={() => onRead(nextOf(lines, id))}
        onBack={() => onRead(null)}
        onOpenItem={() => onOpenItem(openItem.id)}
      />
    )
  }

  const viewer = data.participants.find((p) => p.user_id === viewerId) ?? null
  const short = viewer?.short ?? '?'
  const name = viewer?.display_name
  const kindWord = (kind: string) => t(`vinnubord.panel.act.kind.${kind}`)

  const row = (l: MineLine) => {
    if (l.kind === 'item') {
      return (
        <Row
          key={`item:${l.item.id}`}
          short={short}
          name={name}
          title={t('vinnubord.mine.itemLine', { title: l.item.title })}
          meta={t('vinnubord.mine.itemLineMeta')}
          kind="item"
          kindLabel={kindWord('item')}
          onClick={() => onOpenItem(l.item.id)}
        />
      )
    }
    const isAction = l.kind === 'action'
    const id = isAction ? l.action.id : l.question.id
    const title = isAction
      ? actionParts(l.action).title
      : actionParts({ title: null, body: l.question.body, advice: null }).title
    const kind = isAction ? l.action.kind : 'text'
    return (
      <Row
        key={`${l.kind}:${id}`}
        short={short}
        name={name}
        title={title}
        meta={
          <>
            {l.item.title}
            {l.at && ` · ${t('vinnubord.mine.set', { when: formatStampShort(l.at) })}`}
          </>
        }
        kind={kind}
        kindLabel={kindWord(kind)}
        onClick={() => onRead({ kind: l.kind, id })}
      />
    )
  }

  const snoozedRow = (s: { action: Action; item: Item; until: string; reason: string | null }) => {
    const reason = s.reason?.trim() ?? ''
    return (
      <Row
        key={`snoozed:${s.action.id}`}
        quiet
        short={short}
        name={name}
        title={actionParts(s.action).title}
        meta={
          <>
            <span className="hg-back-day">{t('vinnubord.panel.act.backOn', { day: snoozeDay(s.until) })}</span>
            {reason !== '' && ` · ${reason}`}
            {` · ${s.item.title}`}
          </>
        }
        onClick={() => onRead({ kind: 'action', id: s.action.id })}
      />
    )
  }

  const doneRow = (d: { action: Action; item: Item }) => {
    const view = answerView(d.action)
    const words = view ? answerWords(view, t) : null
    return (
      <Row
        key={`done:${d.action.id}`}
        quiet
        short={short}
        name={name}
        title={actionParts(d.action).title}
        meta={
          <>
            {words && view && (
              <>
                <span className={`hg-ans-${view.tone}`}>{words.answer}</span>
                {words.note !== '' && `, ${words.note}`}
                {' · '}
              </>
            )}
            {d.item.title}
          </>
        }
        onClick={() => onRead({ kind: 'action', id: d.action.id })}
      />
    )
  }

  return (
    <div className="hg-mine">
      <header className="hg-mine-head hg-pn-head">
        <div className="hg-mine-eyebrow">{t('vinnubord.mine.label')}</div>
        <h2 className="hg-mine-count">{t('vinnubord.mine.count', { count: lines.length })}</h2>
        <p className="hg-mine-lead">{t('vinnubord.mine.lead')}</p>
      </header>
      <div className="hg-mine-body hg-pn-body">
        {lines.length > 0 ? <ul className="hg-pn-list">{lines.map(row)}</ul> : <p className="hg-mine-empty">{t('vinnubord.mine.empty')}</p>}
        {later.length > 0 && (
          <details className="hg-details">
            <summary>{t('vinnubord.mine.snoozed', { count: later.length })}</summary>
            <ul className="hg-pn-list">{later.map(snoozedRow)}</ul>
          </details>
        )}
        {done.length > 0 && (
          <details className="hg-details">
            <summary>{t('vinnubord.mine.done', { count: done.length })}</summary>
            <ul className="hg-pn-list">{done.map(doneRow)}</ul>
          </details>
        )}
      </div>
    </div>
  )
}

type RowProps = {
  short: string
  name: string | undefined
  title: string
  meta: ReactNode
  // The kind chip; quiet rows (snoozed, done) have none, like the closed rows of a card.
  kind?: string
  kindLabel?: string
  quiet?: boolean
  onClick: () => void
}

// One line: the action row of a card without its check box.
function Row({ short, name, title, meta, kind, kindLabel, quiet = false, onClick }: RowProps) {
  const { t } = useTranslation()
  return (
    <li className={`hg-act${quiet ? ' hg-act-quiet' : ''}`}>
      <div className="hg-act-row">
        <button type="button" className="hg-act-open" onClick={onClick} aria-label={t('vinnubord.panel.act.open', { title })}>
          <span className="hg-av" title={name}>
            {short}
          </span>
          <span className="hg-act-main">
            <div className="hg-act-title">{title}</div>
            <div className="hg-act-meta">{meta}</div>
          </span>
          {!quiet && kind && <span className={`hg-kind hg-kind-${kind}`}>{kindLabel}</span>}
        </button>
      </div>
    </li>
  )
}
