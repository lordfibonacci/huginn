import type { TFunction } from 'i18next'
import { isSnoozed } from './snooze'
import type { Action } from './types'

export const ACTION_TITLE_MAX = 120
export const ACTION_TITLE_CLIP = 90

export type ActionParts = { title: string; body: string; advice: string | null }

const ADVICE_PREFIX = 'Ráðlegging:'

function clip(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= ACTION_TITLE_CLIP) return flat
  const cut = flat.slice(0, ACTION_TITLE_CLIP)
  // Cut inside a word: fall back to the last space.
  if (flat[ACTION_TITLE_CLIP] !== ' ') {
    const space = cut.lastIndexOf(' ')
    if (space > 0) return cut.slice(0, space)
  }
  return cut.trim()
}

// Splits an action into heading, text and advice. Columns win over body parsing.
export function actionParts(action: Pick<Action, 'title' | 'body' | 'advice'>): ActionParts {
  const text = action.body.replace(/\r\n/g, '\n')
  if (action.title !== null) return { title: action.title, body: text, advice: action.advice }
  let paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p !== '')
  let advice: string | null = action.advice
  const at = paras.findIndex((p) => p.startsWith(ADVICE_PREFIX))
  if (at !== -1) {
    advice = action.advice ?? paras[at].slice(ADVICE_PREFIX.length).trim()
    paras = paras.filter((_, i) => i !== at)
  }
  const whole = paras.join('\n\n')
  if (paras.length >= 2 && paras[0].length <= ACTION_TITLE_MAX) {
    return { title: paras[0], body: paras.slice(1).join('\n\n'), advice }
  }
  return { title: clip(whole), body: whole, advice }
}

export type ActionGroups = { active: Action[]; snoozed: Action[]; closed: Action[] }

function oldestFirst(a: Action, b: Action): number {
  const at = a.created_at ?? ''
  const bt = b.created_at ?? ''
  if (at !== bt) return at < bt ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function groupActions(actions: Action[], today: string): ActionGroups {
  const groups: ActionGroups = { active: [], snoozed: [], closed: [] }
  for (const a of [...actions].sort(oldestFirst)) {
    if (a.done_at !== null || a.cancelled) groups.closed.push(a)
    else if (isSnoozed(a.snoozed_until, today)) groups.snoozed.push(a)
    else groups.active.push(a)
  }
  return groups
}

export type AnswerView = { tone: 'yes' | 'no' | 'done' | 'text' | 'cancelled'; note: string }

// How a closed action reads: null while it is open.
export function answerView(action: Action): AnswerView | null {
  if (action.cancelled) return { tone: 'cancelled', note: action.cancel_reason ?? '' }
  if (action.done_at === null) return null
  if (action.kind === 'yesno' && action.answer) return { tone: action.answer, note: action.answer_text ?? '' }
  if (action.kind === 'text' && action.answer_text) return { tone: 'text', note: action.answer_text }
  return { tone: 'done', note: '' }
}

// The words of a closed action, shared by the row and the reader: the answer and
// the note after it. A text answer is the note itself, so it is not repeated.
export function answerWords(view: AnswerView, t: TFunction): { answer: string; note: string } {
  const answer =
    view.tone === 'cancelled'
      ? t('vinnubord.panel.actionCancelled')
      : view.tone === 'text'
        ? t('vinnubord.panel.act.answerText', { text: view.note })
        : t(`vinnubord.panel.act.${view.tone}`)
  return { answer, note: view.tone === 'text' ? '' : view.note.trim() }
}

export function paragraphs(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p !== '')
}
