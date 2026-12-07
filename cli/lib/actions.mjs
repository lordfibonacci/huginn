export const ACTION_TITLE_MAX = 120
export const ACTION_TITLE_CLIP = 90

const ADVICE_PREFIX = 'Ráðlegging:'

function clip(text) {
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
export function actionParts(action) {
  const text = action.body.replace(/\r\n/g, '\n')
  if (action.title !== null) return { title: action.title, body: text, advice: action.advice }
  let paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p !== '')
  let advice = action.advice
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

// Labels of the three answer kinds, as the web shows them.
export const KIND_LABEL = { check: 'Gera', yesno: 'Já eða nei', text: 'Svar' }

// The answer of a closed action as one line. clean is oneLine from format.mjs,
// passed in so this file imports nothing.
export function answerText(action, clean) {
  if (action.cancelled) return 'fellt niður'
  const note = clean(action.answer_text)
  if (action.kind === 'yesno') return `${action.answer === 'no' ? 'Nei' : 'Já'}${note ? `, ${note}` : ''}`
  if (action.kind === 'text') return `Svar: ${note}`
  return 'Gert'
}
