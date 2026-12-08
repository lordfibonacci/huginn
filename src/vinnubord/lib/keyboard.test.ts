import { describe, expect, it } from 'vitest'
import { KEYBOARD_MIN_PX, keyboardUp } from './keyboard'

describe('keyboardUp', () => {
  it('is down at full height', () => {
    expect(keyboardUp(844, 844)).toBe(false)
  })
  it('is down when only the address bar moved', () => {
    expect(keyboardUp(784, 844)).toBe(false)
  })
  it('is down at the threshold itself and up past it', () => {
    expect(keyboardUp(844 - KEYBOARD_MIN_PX, 844)).toBe(false)
    expect(keyboardUp(844 - KEYBOARD_MIN_PX - 1, 844)).toBe(true)
  })
  it('is up with a keyboard', () => {
    expect(keyboardUp(500, 844)).toBe(true)
  })
})
