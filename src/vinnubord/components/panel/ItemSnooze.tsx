import { useTranslation } from 'react-i18next'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { snoozeItem, updateItem, wakeItem } from '../../lib/api'
import type { BoardToday } from '../../lib/mine'
import { isBack, isSnoozed, snoozeDay } from '../../lib/snooze'
import { isOpen } from '../../lib/status'
import type { Event, Item } from '../../lib/types'
import { PastWaits } from './PastWaits'
import { SnoozeMenu } from './SnoozeMenu'

// Card snooze on the Staða tab, above the status control. A card snoozed on its own
// reads "Frestað til <dagur>" with the reason and "Taka upp núna"; if it waits on an
// outsider it reads "Bíður: <nafn>, gá aftur <dagur>" instead. A card whose every
// action is snoozed says so, with no button (the snooze is computed, never stored).
// Otherwise "Fresta spjaldi" with the snooze menu and "Í bið, enginn dagur", beside
// "Bíður utanaðkomandi" (a snooze that also names who). A card that is back and still
// carries a name says who it waited on above the two menus: "Komið aftur" for two
// days, then "Beðið var eftir <nafn>." until it is snoozed again or moves.
// Under the section, PastWaits lists the earlier outside waits ("Fyrri bið") in every one
// of these states. A parked or closed card gets neither.
export function ItemSnooze({ item, day, events }: { item: Item; day: BoardToday; events: Event[] }) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  // day.today is '' (NO_TODAY) until the board has loaded.
  if (day.today === '' || !isOpen(item) || item.status === 'parked') return null

  const computed = day.snoozed.get(item.id)
  let body
  if (isSnoozed(item.snoozed_until, day.today)) {
    const reason = item.snooze_reason?.trim() ?? ''
    const until = snoozeDay(item.snoozed_until as string)
    const who = item.waits_for?.trim() ?? ''
    body = (
      <>
        <p className="hg-pn-meta">
          {who !== ''
            ? t('vinnubord.panel.act.waitState', { who, day: until })
            : t('vinnubord.panel.act.snoozedState', { day: until })}
          {reason !== '' && `, ${reason}`}
        </p>
        <button type="button" className="hg-btn" disabled={busy} onClick={() => void run(() => wakeItem(item.id))}>
          {t('vinnubord.panel.act.wake')}
        </button>
      </>
    )
  } else if (computed) {
    body = (
      <p className="hg-pn-meta">
        {/* A line break, not a space: some days end without a period ("3. mars"). */}
        {t('vinnubord.panel.act.snoozedState', { day: snoozeDay(computed.until) })}
        <br />
        {t('vinnubord.panel.act.itemSnoozedBy')}
      </p>
    )
  } else {
    const was = item.waits_for?.trim() ?? ''
    // One name for both menus: the browser closes one when the other opens.
    const group = `snooze-${item.id}`
    body = (
      <>
        {was !== '' && item.snoozed_until !== null && (
          <p className="hg-pn-meta">
            {isBack(item.snoozed_until, day.today)
              ? t('vinnubord.panel.act.waitBack', { who: was })
              : t('vinnubord.panel.act.waitWas', { who: was })}
          </p>
        )}
        <SnoozeMenu
          group={group}
          today={day.today}
          label={t('vinnubord.panel.act.itemSnooze')}
          busy={busy}
          onPick={(until, reason) => void run(() => snoozeItem(item.id, until, reason))}
          onPark={() => void run(() => updateItem(item.id, { status: 'parked', waiting_on: null }))}
        />
        <SnoozeMenu
          who
          group={group}
          today={day.today}
          label={t('vinnubord.panel.act.waitOutside')}
          busy={busy}
          onPick={(until, reason, name) => void run(() => snoozeItem(item.id, until, reason, name))}
        />
      </>
    )
  }

  return (
    <>
      <section className="hg-pn-sec">
        {body}
        {error && (
          <p className="hg-pn-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <PastWaits events={events} item={item} today={day.today} />
    </>
  )
}
