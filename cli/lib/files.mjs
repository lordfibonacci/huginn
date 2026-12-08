// Copy of the document rule in src/vinnubord/lib/files.ts, kept equal by
// parity.test.mjs. A file row with comment_id is a picture in a chat message
// (0022), never a document: it is not listed, not counted and not mirrored.

import { oneLine, shortId } from './format.mjs'

export function isPicture(file) {
  return Boolean(file.comment_id)
}

export function documentFiles(files) {
  return files.filter((f) => !isPicture(f))
}

function timeOf(at) {
  if (!at) return Number.NEGATIVE_INFINITY
  const t = Date.parse(at)
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t
}

// The order of sortFiles on the web: the replace stamp or the upload stamp, then the id.
function sortFiles(files) {
  const at = (f) => timeOf(f.updated_at || f.created_at)
  return [...files].sort((a, b) => {
    const ta = at(a)
    const tb = at(b)
    if (ta !== tb) return ta < tb ? -1 : 1
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

// The pictures of each message, by comment id, each list in the order of the web's sortFiles.
export function picturesByComment(files) {
  const map = new Map()
  for (const f of sortFiles(files)) {
    if (!isPicture(f)) continue
    const list = map.get(f.comment_id)
    if (list) list.push(f)
    else map.set(f.comment_id, [f])
  }
  return map
}

export const EMPTY_MESSAGE = '(tóm skilaboð, myndin vistaðist ekki)'

// One line per picture, under the head line of its message.
export function pictureLines(pictures, indent) {
  return pictures.map((f) => `${indent}Mynd: ${oneLine(f.name)} #${shortId(f.id)}`)
}

// The text after the colon of a message's head line: ' ' and the first line of the text,
// '' for a message with only pictures, ' ' and EMPTY_MESSAGE for one with neither.
export function messageText(first, pictures) {
  if (first !== '') return ` ${first}`
  return pictures.length ? '' : ` ${EMPTY_MESSAGE}`
}
