// Copy of the document rule in src/vinnubord/lib/files.ts, kept equal by
// parity.test.mjs. A file row with comment_id is a picture in a chat message
// (0022), never a document: it is not listed, not counted and not mirrored.

export function isPicture(file) {
  return Boolean(file.comment_id)
}

export function documentFiles(files) {
  return files.filter((f) => !isPicture(f))
}
