import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WAITS_FOR_MAX, addDays, snoozeChoices, snoozeDay } from '../../lib/snooze'

type SnoozeMenuProps = {
  today: string
  label: string // the summary button text
  up?: boolean // opens upward (in the reader's answer bar)
  busy: boolean
  who?: boolean // adds a first field for who the card waits on, required before a day
  group?: string // menus with the same group close each other (the details name)
  onPick: (until: string, reason: string | null, who: string | null) => void
  onPark?: () => void // adds "Í bið, enginn dagur" as the last choice
}

// "Fresta": a reason (optional), tomorrow, 3 days, a week, 10 days, a month, a picked day and, for a
// card, "Í bið, enginn dagur". A pick closes the menu and clears the reason.
// With who, a first field takes the name of who the card waits on, required first.
// The date field never offers today or an earlier day (min), and a typed one is
// ignored.
export function SnoozeMenu({ today, label, up = false, busy, who = false, group, onPick, onPark }: SnoozeMenuProps) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const [name, setName] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)

  // Focus goes back to the summary, so it does not drop to the page.
  const close = () => {
    menu.current?.removeAttribute('open')
    menu.current?.querySelector('summary')?.focus()
    setReason('')
    setName('')
  }
  const nameMissing = who && name.trim() === ''
  const pick = (until: string) => {
    if (busy || until <= today || nameMissing) return
    const r = reason.trim()
    onPick(until, r === '' ? null : r, who ? name.trim() : null)
    close()
  }

  return (
    <details
      ref={menu}
      name={group}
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
        {who && (
          <input
            type="text"
            value={name}
            maxLength={WAITS_FOR_MAX}
            placeholder={t('vinnubord.panel.act.waitWho')}
            aria-label={t('vinnubord.panel.act.waitWho')}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        <input
          type="text"
          value={reason}
          maxLength={80}
          placeholder={t('vinnubord.panel.act.snoozeReason')}
          aria-label={t('vinnubord.panel.act.snoozeReason')}
          onChange={(e) => setReason(e.target.value)}
        />
        {snoozeChoices(today).map((c) => (
          <button key={c.key} type="button" disabled={busy || nameMissing} onClick={() => pick(c.until)}>
            {t(`vinnubord.panel.act.${c.key}`)}
            <span>{snoozeDay(c.until)}</span>
          </button>
        ))}
        <label>
          <span>{t('vinnubord.panel.act.pickDay')}</span>
          <input
            type="date"
            min={addDays(today, 1)}
            disabled={busy || nameMissing}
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
