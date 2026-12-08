import { useRef } from 'react'

type MoveMenuProps = {
  label: string // the summary button text
  busy: boolean
  group?: string // menus with the same group close each other (the details name)
  people: { id: string; name: string }[]
  onPick: (userId: string) => void
}

// "Færa á": hands an open action to another participant. One pick moves it and closes
// the menu. It opens upward, in the reader's answer bar beside Fresta, and stops Esc
// like the snooze menu, so Esc closes only the menu.
export function MoveMenu({ label, busy, group, people, onPick }: MoveMenuProps) {
  const menu = useRef<HTMLDetailsElement>(null)
  if (people.length === 0) return null

  const close = () => {
    menu.current?.removeAttribute('open')
    menu.current?.querySelector('summary')?.focus()
  }

  return (
    <details
      ref={menu}
      name={group}
      className="hg-snooze hg-snooze-up"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !e.currentTarget.open) return
        e.stopPropagation()
        close()
      }}
    >
      <summary className="hg-btn hg-btn-ghost">{label}</summary>
      <div className="hg-snooze-menu">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={busy}
            onClick={() => {
              if (busy) return
              onPick(p.id)
              close()
            }}
          >
            {p.name}
          </button>
        ))}
      </div>
    </details>
  )
}
