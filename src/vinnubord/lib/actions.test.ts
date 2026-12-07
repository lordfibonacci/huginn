import { describe, it, expect } from 'vitest'
import { actionParts } from './actions'

describe('actionParts', () => {
  it('a title wins', () => {
    expect(actionParts({ title: 'T', body: 'meginmál', advice: 'ráð' })).toEqual({ title: 'T', body: 'meginmál', advice: 'ráð' })
  })
  it('three part body: heading, text, advice', () => {
    const body = 'Senda prófpóst\n\nClaude þarf eitt eintak.\nÍ tveimur línum.\n\nRáðlegging: Gerðu þetta fyrst.'
    expect(actionParts({ title: null, body, advice: null })).toEqual({
      title: 'Senda prófpóst', body: 'Claude þarf eitt eintak.\nÍ tveimur línum.', advice: 'Gerðu þetta fyrst.',
    })
  })
  it('single paragraph', () => {
    const body = 'Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í lykilorðastjóra og segja Árna frá.'
    const p = actionParts({ title: null, body, advice: null })
    expect(p.title).toBe('Kveikja á 2FA með appi (ekki SMS) á GitHub, Supabase og Vercel. Geyma varakóðana í')
    expect(p.body).toBe(body)
    expect(p.advice).toBeNull()
  })
  it('a first paragraph over 120 characters is not a heading', () => {
    const long = 'a'.repeat(121)
    const p = actionParts({ title: null, body: `${long}\n\nmeira`, advice: null })
    expect(p.title).toBe('a'.repeat(90))
    expect(p.body).toBe(`${long}\n\nmeira`)
  })
  it('CRLF bodies split like LF bodies', () => {
    expect(actionParts({ title: null, body: 'Fyrirsögn\r\n\r\nTexti', advice: null }).title).toBe('Fyrirsögn')
  })
  it('an explicit advice column beats an advice paragraph', () => {
    expect(actionParts({ title: 'T', body: 'x\n\nRáðlegging: gamalt', advice: 'nýtt' }).advice).toBe('nýtt')
  })
})
