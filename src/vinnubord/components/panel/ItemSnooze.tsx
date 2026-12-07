import { useTranslation } from 'react-i18next'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { snoozeItem, updateItem, wakeItem } from '../../lib/api'
import type { BoardToday } from '../../lib/mine'
import { isSnoozed, snoozeDay } from '../../lib/snooze'
import { isOpen } from '../../lib/status'
import type { Item } from '../../lib/types'
import { SnoozeMenu } from './SnoozeMenu'

// Card snooze on the Staða tab, above the status control. A card snoozed on its own
// reads "Frestað til <dagur>" with the reason and "Taka upp núna". A card whose every
// action is snoozed says so, with no button (the snooze is computed, never stored).
// Otherwise "Fresta spjaldi" with the snooze menu and "Í bið, enginn dagur".
export function ItemSnooze({ item, day }: { item: Item; day: BoardToday }) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  // day.today is '' (NO_TODAY) until the board has loaded.
  if (day.today === '' || !isOpen(item) || item.status === 'parked') return null

  const computed = day.snoozed.get(item.id)
  let body
  if (isSnoozed(item.snoozed_until, day.today)) {
    const reason = item.snooze_reason?.trim() ?? ''
    body = (
      <>
        <p className="hg-pn-meta">
          {t('vinnubord.panel.act.snoozedState', { day: snoozeDay(item.snoozed_until as string) })}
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
    body = (
      <SnoozeMenu
        today={day.today}
        label={t('vinnubord.panel.act.itemSnooze')}
        busy={busy}
        onPick={(until, reason) => void run(() => snoozeItem(item.id, until, reason))}
        onPark={() => void run(() => updateItem(item.id, { status: 'parked', waiting_on: null }))}
      />
    )
  }

  return (
    <section className="hg-pn-sec">
      {body}
      {error && (
        <p className="hg-pn-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
