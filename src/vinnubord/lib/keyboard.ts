// The on screen keyboard is up when the visual viewport is more than this
// much lower than the tallest it has been at this width. The address bar of a
// phone browser moves the height by about 60 px, a keyboard by 250 px or more.
export const KEYBOARD_MIN_PX = 150

export function keyboardUp(height: number, tallest: number): boolean {
  return tallest - height > KEYBOARD_MIN_PX
}
