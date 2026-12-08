// What the reader's answer area starts from when a closed action is edited, where that edit stands and when it ends, and who an open action can be handed to.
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

// Where an edit of a closed answer stands. 'form': the edit form over the closed row, with
// the old answer and "Hætta við". 'open': the edit goes on but the old answer is gone (the
// reopen landed here, or the row reads open), so the ordinary open form holds the typed
// text and a plain send finishes it. 'none': no edit, or the action was cancelled.
export type EditStage = 'form' | 'open' | 'none'
export function editStage(
  editing: boolean,
  reopened: boolean,
  action: Pick<Action, 'done_at' | 'cancelled'>,
): EditStage {
  if (!editing || action.cancelled) return 'none'
  return !reopened && action.done_at !== null ? 'form' : 'open'
}

// Whether an edit whose reopen landed here is over: the writes are done and the row reads
// closed. The second write was refused (closed by someone else, or an earlier answer of
// this edit that did land), or a later load or send brought the closed row. The plain form
// can no longer finish it, so the closed view takes over. While the writes run (busy) the
// row still reads closed and the edit goes on; a row that reads open keeps the typed text.
export function endsEdit(
  editing: boolean,
  reopened: boolean,
  busy: boolean,
  action: Pick<Action, 'done_at' | 'cancelled'>,
): boolean {
  return editing && reopened && !busy && (action.done_at !== null || action.cancelled)
}

// Everyone but the current owner, in the order given. The service user always reads Claude.
export function moveTargets(participants: Participant[], ownerId: string): { id: string; name: string }[] {
  return participants
    .filter((p) => p.user_id !== ownerId)
    .map((p) => ({ id: p.user_id, name: p.is_service ? 'Claude' : p.display_name }))
}
