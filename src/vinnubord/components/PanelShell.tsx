import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useIsMobile } from '../../shared/hooks/useIsMobile'

type Props = {
  open: boolean
  // Esc: one step back. The reader closes before the panel, and an item
  // opened from Hjá þér or a module before what it was opened from.
  onBack: () => void
  // Accessible name of the panel.
  label: string
  children: ReactNode
  // A reader is open: the side panel takes the wider reader width.
  wide?: boolean
}

// How long closed content stays mounted so it can slide out. Matches
// --hg-dur-panel; with reduced motion the slide is instant anyway.
const EXIT_MS = 450

// The panel frame. From 768 px a fixed layer on the right that slides in.
// Below that a page: from the top edge of the screen down to the bottom bar,
// over the top bar, with the same slide. Nothing is dragged; the back button
// of the bottom bar, the phone's own back and Esc close it. Rendered outside
// the board, so pointer events here never reach the viewport or the card
// drag; the data-panel mark is kept for Board's click guard anyway.
export function PanelShell({ open, onBack, label, children, wide = false }: Props) {
  const narrow = useIsMobile()

  // Keep the last content while the panel slides out, then unmount it so a
  // later open starts fresh.
  const last = useRef<ReactNode>(null)
  if (open) last.current = children
  const [linger, setLinger] = useState(open)
  useEffect(() => {
    if (open) {
      setLinger(true)
      return
    }
    const timer = setTimeout(() => setLinger(false), EXIT_MS)
    return () => clearTimeout(timer)
  }, [open])
  const content = open ? children : linger ? last.current : null
  // The lingering content keeps its width too, so a reader closed with the
  // panel slides out wide instead of narrowing on the way.
  const lastWide = useRef(wide)
  if (open) lastWide.current = wide
  const isWide = open ? wide : linger && lastWide.current

  // Esc goes one step back. Inside a text field it only leaves the field, so
  // a half written answer or comment is not thrown away by a stray key.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const target = e.target as HTMLElement | null
      if (target?.closest?.('input, textarea, select')) {
        target.blur()
        return
      }
      onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onBack])

  const cls = ['hg-panel', narrow ? 'hg-panel-page' : 'hg-panel-side', open ? 'hg-panel-open' : '', isWide ? 'hg-panel-wide' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <aside className={cls} data-panel="" aria-label={label} aria-hidden={!open || undefined} inert={!open}>
      {content}
    </aside>
  )
}
