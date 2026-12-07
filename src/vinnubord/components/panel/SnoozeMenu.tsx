import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, snoozeChoices, snoozeDay } from '../../lib/snooze'

type SnoozeMenuProps = {
  today: string
  label: string // the summary button text
  up?: boolean // opens upward (in the reader's answer bar)
  busy: boolean
  onPick: (until: string, reason: string | null) => void
  onPark?: () => void // adds "Í bið, enginn dagur" as the last choice
}

// "Fresta": a reason (optional), tomorrow, a week, a month, a picked day and,
// for a card, "Í bið, enginn dagur". A pick closes the menu and clears the reason.
// The date field never offers today or an earlier day (min), and a typed one is ignored.
export function SnoozeMenu({ today, label, up = false, busy, onPick, onPark }: SnoozeMenuProps) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)

  // Focus goes back to the summary, so it does not drop to the page.
  const close = () => {
    menu.current?.removeAttribute('open')
    menu.current?.querySelector('summary')?.focus()
    setReason('')
  }
  const pick = (until: string) => {
    if (busy || until <= today) return
    const r = reason.trim()
    onPick(until, r === '' ? null : r)
    close()
  }

  return (
    <details
      ref={menu}
      className={'hg-snooze' + (up ? ' hg-snooze-up' : '')}
      // The card menu opens downward near the foot of a scrolling panel body: bring
      // all of it into view. The reader's upward menu sits above a fixed answer bar.
      onToggle={(e) => {
        if (up || !e.currentTarget.open) return
        e.currentTarget.querySelector('.hg-snooze-menu')?.scrollIntoView({ block: 'nearest' })
      }}
      // Esc closes only the menu: stopping the event here keeps it from the window
      // listener in PanelShell, which would close the reader or the panel.
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !e.currentTarget.open) return
        e.stopPropagation()
        close()
      }}
    >
      <summary className="hg-btn hg-btn-ghost">{label}</summary>
      <div className="hg-snooze-menu">
        <input
          type="text"
          value={reason}
          maxLength={80}
          placeholder={t('vinnubord.panel.act.snoozeReason')}
          aria-label={t('vinnubord.panel.act.snoozeReason')}
          onChange={(e) => setReason(e.target.value)}
        />
        {snoozeChoices(today).map((c) => (
          <button key={c.key} type="button" disabled={busy} onClick={() => pick(c.until)}>
            {t(`vinnubord.panel.act.${c.key}`)}
            <span>{snoozeDay(c.until)}</span>
          </button>
        ))}
        <label>
          <span>{t('vinnubord.panel.act.pickDay')}</span>
          <input
            type="date"
            min={addDays(today, 1)}
            disabled={busy}
            onChange={(e) => {
              // Uncontrolled: typing the year digit by digit passes through early
              // days (0002, 0020, ...), which are ignored until the day is later
              // than today.
              const day = e.target.value
              if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= today) return
              pick(day)
              e.target.value = ''
            }}
          />
        </label>
        {onPark && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (busy) return
              onPark()
              close()
            }}
          >
            {t('vinnubord.panel.act.park')}
          </button>
        )}
      </div>
    </details>
  )
}
