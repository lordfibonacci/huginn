// Pictures in chat (spec 2026-12-08, 5.7): what is taken, under which name, and when a thumbnail url is asked again.
import { MAX_NAME_LENGTH, type UploadCheck } from './upload'

export const PICTURE_MAX = 4
export const PICTURE_MAX_BYTES = 10485760
export const PICTURE_REFUSED = 'Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.'
export const PICTURE_TOO_MANY = 'Mest 4 myndir í einum skilaboðum.'
// The accept list of the file chooser.
export const PICTURE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
// How long a signed thumbnail url is used before it is asked again. Urls are signed for an hour.
export const PICTURE_URL_REUSE_MS = 45 * 60 * 1000

export type PictureExt = 'png' | 'jpg' | 'webp' | 'gif'
export type PictureFile = { name: string; type: string; size: number }

const BY_MIME: Record<string, PictureExt> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
}
const BY_EXTENSION: Record<string, PictureExt> = {
  png: 'png', jpg: 'jpg', jpeg: 'jpg', webp: 'webp', gif: 'gif',
}

// By the mime type when the file has one, else by the extension of its name. null: not a picture we take.
export function pictureExt(file: Pick<PictureFile, 'name' | 'type'>): PictureExt | null {
  if (file.type !== '') return BY_MIME[file.type.toLowerCase()] ?? null
  const dot = file.name.lastIndexOf('.')
  if (dot < 0) return null
  return BY_EXTENSION[file.name.slice(dot + 1).toLowerCase()] ?? null
}

// ok for one of the four types, more than 0 and at most PICTURE_MAX_BYTES bytes; every refusal reads PICTURE_REFUSED.
export function checkPicture(file: PictureFile): UploadCheck {
  if (pictureExt(file) === null || file.size <= 0 || file.size > PICTURE_MAX_BYTES) {
    return { ok: false, reason: PICTURE_REFUSED }
  }
  return { ok: true }
}

const two = (n: number): string => String(n).padStart(2, '0')

// The name the picture is stored under. A pasted file with no name, or with the name browsers give a
// clipboard bitmap (image.<ext>), and any file whose name is longer than MAX_NAME_LENGTH, is called
// skjaskot-YYYY-MM-DD-HHMM.<ext> from the local time of now; when that name is in taken, -2, -3 and
// so on go before the extension. Every other file keeps its own name unchanged.
export function pictureName(
  file: Pick<PictureFile, 'name' | 'type'>,
  pasted: boolean,
  now: Date,
  taken: string[],
): string {
  const bitmap = pasted && (file.name === '' || /^image\.[A-Za-z0-9]+$/.test(file.name))
  if (!bitmap && file.name.length <= MAX_NAME_LENGTH) return file.name
  const ext = pictureExt(file) ?? 'png'
  const stem = `skjaskot-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`
  let name = `${stem}.${ext}`
  for (let n = 2; taken.includes(name); n += 1) name = `${stem}-${n}.${ext}`
  return name
}

// Which of the offered files join the waiting ones, under which names. Walks offered in order: a file
// checkPicture refuses is skipped (error PICTURE_REFUSED), and the walk stops with PICTURE_TOO_MANY at
// the first file that would be number PICTURE_MAX + 1. error is the last refusal, null when all were taken.
export function takePictures(
  waiting: string[], // names of the pictures already waiting
  offered: PictureFile[],
  pasted: boolean,
  now: Date,
): { taken: { index: number; name: string }[]; error: string | null } {
  const names = [...waiting]
  const taken: { index: number; name: string }[] = []
  let error: string | null = null
  for (let index = 0; index < offered.length; index += 1) {
    const file = offered[index]
    const check = checkPicture(file)
    if (!check.ok) {
      error = PICTURE_REFUSED
      continue
    }
    if (names.length >= PICTURE_MAX) {
      error = PICTURE_TOO_MANY
      break
    }
    const name = pictureName(file, pasted, now, names)
    names.push(name)
    taken.push({ index, name })
  }
  return { taken, error }
}

// What a paste hands to the picture tray: the image files, and nothing when the clipboard also
// carries text (Word and Excel put a picture of the text beside it).
export function pasteTakes<F extends { type: string }>(text: string, files: F[]): F[] {
  if (text.trim() !== '') return []
  return files.filter((f) => f.type.startsWith('image/'))
}

// The paths whose signed url must be asked: not in have, or asked more than PICTURE_URL_REUSE_MS
// before now. In the order given, each path once.
export function urlsToAsk(paths: string[], have: ReadonlyMap<string, { at: number }>, now: number): string[] {
  const out: string[] = []
  for (const path of paths) {
    if (out.includes(path)) continue
    const got = have.get(path)
    if (!got || now - got.at > PICTURE_URL_REUSE_MS) out.push(path)
  }
  return out
}
