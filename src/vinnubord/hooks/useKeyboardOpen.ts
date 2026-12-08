import { useEffect, useState } from 'react'
import { KEYBOARD_MIN_PX, keyboardUp } from '../lib/keyboard'

// True while the on screen keyboard is up where the layout viewport follows it
// (not on an iPhone, see read below), read from the visual viewport: the
// height against the tallest it has been at this width (lib/keyboard.ts). A
// turn of the phone starts over, and a pinch zoomed page is left alone. Read
// from the viewport and not from focus, so a button pressed while the
// keyboard closes does not move under the finger.
export function useKeyboardOpen(on: boolean): boolean {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) {
      setUp(false)
      return
    }
    let width = vv.width
    let tallest = vv.height
    const read = () => {
      if (vv.scale !== 1) return
      if (vv.width !== width) {
        width = vv.width
        tallest = vv.height
      }
      tallest = Math.max(tallest, vv.height)
      // Only where the layout viewport follows the keyboard (Android with
      // interactive-widget=resizes-content). On an iPhone the layout viewport
      // keeps its height and the bar is already under the keyboard, so the bar
      // stays as it was.
      setUp(keyboardUp(vv.height, tallest) && window.innerHeight - vv.height < KEYBOARD_MIN_PX)
    }
    vv.addEventListener('resize', read)
    return () => vv.removeEventListener('resize', read)
  }, [on])
  return up
}
