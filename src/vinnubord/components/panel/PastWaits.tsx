import { useTranslation } from 'react-i18next'
import type { Event, Item } from '../../lib/types'
import { PAST_WAITS_SHOWN, pastWaits, waitDays, type PastWait } from '../../lib/waits'

// "Fyrri bið": the earlier waits of the card on someone outside Huginn, newest first,
// read out of the card's events (lib/waits.ts). The three newest show, the rest open
// with "Sýna allar (n)". Nothing is drawn when there are none. The wait the card
// still carries is not here: ItemSnooze shows it above.
export function PastWaits({ events, item, today }: { events: Event[]; item: Item; today: string }) {
  const { t } = useTranslation()
  const waits = pastWaits(events, item, today)
  if (waits.length === 0) return null

  const row = (wait: PastWait) => {
    const days = waitDays(wait, today)
    return (
      <li key={wait.id} className="hg-wait">
        <span>
          {days.to === null
            ? t('vinnubord.panel.act.waitPastDay', { who: wait.who, day: days.from })
            : t('vinnubord.panel.act.waitPast', { who: wait.who, from: days.from, to: days.to })}
        </span>
        {wait.reason !== null && <span className="hg-wait-why">{wait.reason}</span>}
      </li>
    )
  }

  return (
    <section className="hg-pn-sec hg-waits">
      <h3>{t('vinnubord.panel.act.waitPastHead')}</h3>
      <ul className="hg-waits-list">{waits.slice(0, PAST_WAITS_SHOWN).map(row)}</ul>
      {waits.length > PAST_WAITS_SHOWN && (
        <details className="hg-details">
          <summary>{t('vinnubord.panel.act.waitPastAll', { count: waits.length })}</summary>
          <ul className="hg-waits-list">{waits.slice(PAST_WAITS_SHOWN).map(row)}</ul>
        </details>
      )}
    </section>
  )
}
