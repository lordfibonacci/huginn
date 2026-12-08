// What the reader's answer area starts from when a closed action is edited, and who an open action can be handed to.
import type { Action, Participant } from './types'

export type AnswerDraft = { text: string; note: string; noteOpen: boolean; was: 'yes' | 'no' | null }

// A text action's old answer goes into the answer field; a yes or no keeps its note in
// the note field, open only when there is one. A check action has nothing to edit.
export function answerDraft(action: Pick<Action, 'kind' | 'answer' | 'answer_text'>): AnswerDraft {
  const old = action.answer_text?.trim() ? action.answer_text : ''
  if (action.kind === 'text') return { text: old, note: '', noteOpen: false, was: null }
  if (action.kind === 'yesno') return { text: '', note: old, noteOpen: old !== '', was: action.answer }
  return { text: '', note: '', noteOpen: false, was: null }
}

// Everyone but the current owner, in the order given. The service user always reads Claude.
export function moveTargets(participants: Participant[], ownerId: string): { id: string; name: string }[] {
  return participants
    .filter((p) => p.user_id !== ownerId)
    .map((p) => ({ id: p.user_id, name: p.is_service ? 'Claude' : p.display_name }))
}
