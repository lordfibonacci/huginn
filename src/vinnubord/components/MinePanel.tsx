import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStampShort } from '../../shared/lib/dateUtils'
import { actionParts, answerView, answerWords } from '../lib/actions'
import { mineAsked, mineDone, mineNow, mineSnoozed, type BoardToday, type MineLine } from '../lib/mine'
import { mineCounts, mineShown, waitedOn, MINE_FILTERS, MINE_SORTS, type MineSort } from '../lib/mineView'
import { isSnoozed, snoozeDay } from '../lib/snooze'
import { replyOf, serviceIdOf, threadsByAction } from '../lib/thread'
import type { Action, BoardData, Comment, Item } from '../lib/types'
import { useMinePrefs } from '../hooks/useMinePrefs'
import { ActionCheck, useActionDone } from './panel/ActionList'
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
  // Opens the card over the list, which stays mounted under it.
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
// place; the list stays mounted under it (hidden), so scroll and the open folds
// survive Til baka. The action and the question are looked up live, so an answer
// shows here on the next refetch and a line whose row or card is gone goes back to
// the list. The open list is the first folded group, filtered and sorted by the
// viewer's stored choice (useMinePrefs), and the readers walk the shown lines.
export function MinePanel({ data, viewerId, day, now, reading, onRead, onOpenItem }: Props) {
  const { t } = useTranslation()
  const lines = mineNow(data, viewerId, day.today)
  const { prefs, setFilter, setSort, setOpen } = useMinePrefs(data.project.id)
  const counts = mineCounts(lines)
  const shown = mineShown(lines, prefs.filter, prefs.sort)
  // The stamp that opens the grey line, with its separator, or nothing without a stamp.
  const lineStamp = (key: 'set' | 'moved', at: string | null) => {
    const when = at ? formatStampShort(at) : ''
    return when === '' ? '' : `${t(`vinnubord.mine.${key}`, { when })} · `
  }
  const asked = mineAsked(data, viewerId)
  const later = mineSnoozed(data, viewerId, day.today)
  const done = mineDone(data, viewerId, now)
  const threads = threadsByAction(data.comments)
  const serviceId = serviceIdOf(data.participants)

  const openAction = reading?.kind === 'action' ? (data.actions.find((a) => a.id === reading.id) ?? null) : null
  const openQuestion = reading?.kind === 'question' ? (data.questions.find((q) => q.id === reading.id) ?? null) : null
  const itemOf = (id: string) => data.items.find((i) => i.id === id) ?? null
  const openItem = openAction ? itemOf(openAction.item_id) : openQuestion ? itemOf(openQuestion.item_id) : null
  const gone = reading !== null && openItem === null
  useEffect(() => {
    if (gone) onRead(null)
  }, [gone, onRead])

  const viewer = data.participants.find((p) => p.user_id === viewerId) ?? null
  const short = viewer?.short ?? '?'
  const name = viewer?.display_name
  const kindWord = (kind: string) => t(`vinnubord.panel.act.kind.${kind}`)

  const row = (l: MineLine) => {
    if (l.kind === 'item') {
      const waited = waitedOn(l.item, day.today)
      return (
        <Row
          key={`item:${l.item.id}`}
          short={short}
          name={name}
          title={t('vinnubord.mine.itemLine', { title: l.item.title })}
          meta={
            <>
              {lineStamp('moved', l.at)}
              {waited ? t('vinnubord.mine.itemWaited', waited) : t('vinnubord.mine.itemLineMeta')}
            </>
          }
          kind="item"
          kindLabel={kindWord('item')}
          onClick={() => onOpenItem(l.item.id)}
        />
      )
    }
    const isAction = l.kind === 'action' || l.kind === 'ask'
    const id = isAction ? l.action.id : l.question.id
    const title = isAction
      ? actionParts(l.action).title
      : actionParts({ title: null, body: l.question.body, advice: null }).title
    const kind = isAction ? l.action.kind : 'text'
    const props: RowProps = {
      short,
      name,
      title,
      // The replied mark comes first, then the stamp, then the card title, because the
      // meta is clamped to two lines and a long card title would otherwise cut them.
      meta: (
        <>
          {l.kind === 'action' && l.reply?.created_at && (
            <>
              <span className="hg-back-day">
                {t('vinnubord.panel.act.replied', { when: formatStampShort(l.reply.created_at) })}
              </span>
              {' · '}
            </>
          )}
          {lineStamp('set', l.at)}
          {l.item.title}
        </>
      ),
      // An ask line (the service user's) carries the asked chip in place of its kind.
      kind: l.kind === 'ask' ? 'asked' : kind,
      kindLabel: l.kind === 'ask' ? t('vinnubord.panel.act.askedChip') : kindWord(kind),
      onClick: () => onRead({ kind: isAction ? 'action' : 'question', id }),
    }
    // A check line keeps its check box at the front, so one click marks it done.
    if (isAction && l.action.kind === 'check' && !l.action.cancelled) {
      return <CheckRow key={`${l.kind}:${id}`} action={l.action} {...props} />
    }
    return <Row key={`${l.kind}:${id}`} {...props} />
  }

  // An action that waits on Claude: when it was asked, the card, and the day it
  // comes back when it is also snoozed.
  const askedRow = (a: { action: Action; item: Item; asks: Comment[] }) => {
    const stamp = a.asks[0].created_at
    const back = isSnoozed(a.action.snoozed_until, day.today) ? a.action.snoozed_until : null
    return (
      <Row
        key={`asked:${a.action.id}`}
        quiet
        short={short}
        name={name}
        title={actionParts(a.action).title}
        meta={
          <>
            {stamp && `${t('vinnubord.mine.askedSet', { when: formatStampShort(stamp) })} · `}
            {a.item.title}
            {back && (
              <>
                {' · '}
                <span className="hg-back-day">{t('vinnubord.panel.act.backOn', { day: snoozeDay(back) })}</span>
              </>
            )}
          </>
        }
        onClick={() => onRead({ kind: 'action', id: a.action.id })}
      />
    )
  }

  const snoozedRow = (s: { action: Action; item: Item; until: string; reason: string | null }) => {
    const reason = s.reason?.trim() ?? ''
    const reply = replyOf(s.action, threads.get(s.action.id) ?? [], serviceId)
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
            {reply?.created_at && ` · ${t('vinnubord.panel.act.replied', { when: formatStampShort(reply.created_at) })}`}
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

  const reader =
    openAction && openItem ? (
      <ActionReader
        key={openAction.id}
        action={openAction}
        item={openItem}
        participants={data.participants}
        comments={data.comments}
        files={data.files}
        viewerId={viewerId}
        today={day.today}
        sequence={shown.flatMap((l) => (l.kind === 'action' ? [l.action.id] : []))}
        onGo={(id) => onRead({ kind: 'action', id })}
        onBack={() => onRead(null)}
        onOpenItem={() => onOpenItem(openItem.id)}
        backLabel={t('vinnubord.panel.act.toList')}
      />
    ) : openQuestion && openItem ? (
      <QuestionReader
        key={openQuestion.id}
        question={openQuestion}
        item={openItem}
        participants={data.participants}
        hasNext={nextOf(shown, openQuestion.id) !== null}
        onNext={() => onRead(nextOf(shown, openQuestion.id))}
        onBack={() => onRead(null)}
        onOpenItem={() => onOpenItem(openItem.id)}
      />
    ) : null

  return (
    <>
      <div className="hg-mine" hidden={reader !== null}>
        <header className="hg-mine-head hg-pn-head">
          <div className="hg-mine-eyebrow">{t('vinnubord.mine.label')}</div>
          <h2 className="hg-mine-count">{t('vinnubord.mine.count', { count: lines.length })}</h2>
          <p className="hg-mine-lead">{t('vinnubord.mine.lead')}</p>
        </header>
        <div className="hg-mine-body hg-pn-body">
          {lines.length > 0 ? (
            <>
              <div className="hg-mine-bar">
                <div className="hg-reader-mode" role="group" aria-label={t('vinnubord.mine.filterLabel')}>
                  {MINE_FILTERS.map((f) => (
                    <button key={f} type="button" aria-pressed={prefs.filter === f} onClick={() => setFilter(f)}>
                      {t(`vinnubord.mine.filter.${f}`, { count: counts[f] })}
                    </button>
                  ))}
                </div>
                <label className="hg-list-sort">
                  <span className="hg-sr">{t('vinnubord.list.sort')}</span>
                  <select value={prefs.sort} onChange={(e) => setSort(e.target.value as MineSort)}>
                    {MINE_SORTS.map((s) => (
                      <option key={s} value={s}>
                        {t(`vinnubord.mine.sorts.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <details
                className="hg-details"
                open={prefs.open}
                onToggle={(e) => {
                  // The browser also fires toggle for a details created open: save only a change.
                  if (e.currentTarget.open !== prefs.open) setOpen(e.currentTarget.open)
                }}
              >
                <summary>{t('vinnubord.mine.open', { count: shown.length })}</summary>
                {shown.length > 0 ? (
                  <ul className="hg-pn-list">{shown.map(row)}</ul>
                ) : (
                  <p className="hg-mine-empty">{t('vinnubord.mine.filterEmpty')}</p>
                )}
              </details>
            </>
          ) : (
            <p className="hg-mine-empty">{t('vinnubord.mine.empty')}</p>
          )}
          {asked.length > 0 && (
            <details className="hg-details">
              <summary>{t('vinnubord.mine.asked', { count: asked.length })}</summary>
              <ul className="hg-pn-list">{asked.map(askedRow)}</ul>
            </details>
          )}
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
      {reader}
    </>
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
  // The check box of a check line, and the error of its save.
  check?: ReactNode
  error?: string | null
}

// One line: the action row of a card. Only an open check line has the check box.
function Row({ short, name, title, meta, kind, kindLabel, quiet = false, onClick, check, error }: RowProps) {
  const { t } = useTranslation()
  return (
    <li className={`hg-act${quiet ? ' hg-act-quiet' : ''}`}>
      <div className="hg-act-row">
        {check}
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
      {error && (
        <p className="hg-pn-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

// A check line: the row with the check box of a card's action row. A click on the box
// marks the action done and the line leaves the list on the next refetch; a click
// anywhere else opens the reader.
function CheckRow({ action, ...props }: RowProps & { action: Action }) {
  const { checked, busy, error, toggle } = useActionDone(action)
  return (
    <Row
      {...props}
      check={<ActionCheck title={props.title} done={checked} busy={busy} onToggle={() => void toggle()} />}
      error={error}
    />
  )
}
