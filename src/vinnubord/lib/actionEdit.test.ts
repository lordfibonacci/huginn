import { describe, expect, it } from 'vitest'
import { answerDraft, editStage, endsEdit, moveTargets } from './actionEdit'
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

describe('editStage', () => {
  const shut = { done_at: '2026-12-08T10:00:00Z', cancelled: false }
  const open = { done_at: null, cancelled: false }

  it('no edit is none', () => {
    expect(editStage(false, false, shut)).toBe('none')
    expect(editStage(false, true, open)).toBe('none')
  })

  it('an edit over a closed row is the form', () => {
    expect(editStage(true, false, shut)).toBe('form')
  })

  it('the reopen landed here: the open form takes over while the row still reads closed', () => {
    expect(editStage(true, true, shut)).toBe('open')
    expect(editStage(true, true, open)).toBe('open')
  })

  it('a row that reads open ends the edit form', () => {
    expect(editStage(true, false, open)).toBe('open')
  })

  it('a cancelled action has no edit', () => {
    expect(editStage(true, false, { done_at: '2026-12-08T10:00:00Z', cancelled: true })).toBe('none')
    expect(editStage(true, true, { done_at: null, cancelled: true })).toBe('none')
  })
})

describe('endsEdit', () => {
  const shut = { done_at: '2026-12-08T10:00:00Z', cancelled: false }
  const open = { done_at: null, cancelled: false }

  it('a changed answer still on its way keeps the edit', () => {
    expect(endsEdit(true, true, true, shut)).toBe(false)
  })

  it('the second write failed and the row reads open: the typed text stays', () => {
    expect(endsEdit(true, true, false, open)).toBe(false)
  })

  it('the reopen landed but the row reads closed after the writes: the closed view takes over', () => {
    expect(endsEdit(true, true, false, shut)).toBe(true)
    expect(endsEdit(true, true, false, { done_at: null, cancelled: true })).toBe(true)
  })

  it('the edit form before any write is not ended', () => {
    expect(endsEdit(true, false, false, shut)).toBe(false)
  })

  it('no edit has nothing to end', () => {
    expect(endsEdit(false, false, false, shut)).toBe(false)
    expect(endsEdit(false, true, false, shut)).toBe(false)
  })
})
