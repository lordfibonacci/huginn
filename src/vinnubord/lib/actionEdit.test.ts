import { describe, expect, it } from 'vitest'
import { answerDraft } from './actionEdit'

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
