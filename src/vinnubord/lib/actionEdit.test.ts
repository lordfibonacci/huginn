import { describe, expect, it } from 'vitest'
import { answerDraft, moveTargets } from './actionEdit'
import type { Participant } from './types'

describe('answerDraft', () => {
  it('a text answer goes into the answer field', () => {
    expect(answerDraft({ kind: 'text', answer: null, answer_text: 'Fyrsta svar' })).toEqual({
      text: 'Fyrsta svar',
      note: '',
      noteOpen: false,
      was: null,
    })
  })

  it('a yes with a note opens the note', () => {
    expect(answerDraft({ kind: 'yesno', answer: 'yes', answer_text: 'með fyrirvara' })).toEqual({
      text: '',
      note: 'með fyrirvara',
      noteOpen: true,
      was: 'yes',
    })
  })

  it('a yes without a note keeps the note closed', () => {
    const closedNote = { text: '', note: '', noteOpen: false, was: 'no' }
    expect(answerDraft({ kind: 'yesno', answer: 'no', answer_text: null })).toEqual(closedNote)
    expect(answerDraft({ kind: 'yesno', answer: 'no', answer_text: '   ' })).toEqual(closedNote)
  })

  it('a check action has nothing to edit', () => {
    expect(answerDraft({ kind: 'check', answer: null, answer_text: null })).toEqual({
      text: '',
      note: '',
      noteOpen: false,
      was: null,
    })
  })
})

describe('moveTargets', () => {
  const person = (user_id: string, display_name: string, short: string, is_service = false): Participant => ({
    id: `p-${user_id}`,
    created_at: null,
    project_id: 'proj',
    user_id,
    display_name,
    short,
    is_service,
  })
  const heimir = person('u-heimir', 'Heimir', 'H')
  const arni = person('u-arni', 'Árni', 'Á')
  const claude = person('u-claude', 'Claude þjónusta', 'C', true)
  const all = [heimir, arni, claude]

  it('everyone but the owner, in the order given', () => {
    expect(moveTargets(all, heimir.user_id)).toEqual([
      { id: arni.user_id, name: 'Árni' },
      { id: claude.user_id, name: 'Claude' },
    ])
  })

  it('the service user reads Claude whatever its display name', () => {
    expect(moveTargets(all, arni.user_id)[1].name).toBe('Claude')
  })

  it('nobody else means an empty list', () => {
    expect(moveTargets([heimir], heimir.user_id)).toEqual([])
  })
})
