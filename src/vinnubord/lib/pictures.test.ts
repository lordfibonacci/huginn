import { describe, expect, it } from 'vitest'
import {
  PICTURE_URL_REUSE_MS, checkPicture, pasteTakes, pictureExt, pictureName, takePictures, urlsToAsk,
} from './pictures'

const png = (over = {}) => ({ name: 'a.png', type: 'image/png', size: 1000, ...over })
const NOW = new Date(2026, 11, 8, 14, 32)
const REFUSED = 'Aðeins PNG, JPEG, WebP eða GIF, mest 10 MB.'

describe('pictureExt', () => {
  it('the four types by mime', () => {
    expect(pictureExt({ name: 'x', type: 'image/png' })).toBe('png')
    expect(pictureExt({ name: 'x', type: 'image/jpeg' })).toBe('jpg')
    expect(pictureExt({ name: 'x', type: 'image/webp' })).toBe('webp')
    expect(pictureExt({ name: 'x', type: 'image/gif' })).toBe('gif')
  })
  it('a file with no type is read by its extension', () => {
    expect(pictureExt({ name: 'a.PNG', type: '' })).toBe('png')
    expect(pictureExt({ name: 'a.jpeg', type: '' })).toBe('jpg')
    expect(pictureExt({ name: 'noext', type: '' })).toBeNull()
  })
  it('the type wins when there is one', () => {
    expect(pictureExt({ name: 'a.png', type: 'application/pdf' })).toBeNull()
  })
})

describe('checkPicture', () => {
  it('a picture of exactly 10 MB is taken', () => {
    expect(checkPicture(png({ size: 10485760 }))).toEqual({ ok: true })
  })
  it('a picture over 10 MB is refused', () => {
    expect(checkPicture(png({ size: 10485761 }))).toEqual({ ok: false, reason: REFUSED })
    expect(checkPicture(png({ size: 0 }))).toEqual({ ok: false, reason: REFUSED })
  })
  it('another type is refused', () => {
    for (const f of [
      { name: 'a.pdf', type: 'application/pdf', size: 10 },
      { name: 'a.svg', type: 'image/svg+xml', size: 10 },
      { name: 'a.heic', type: 'image/heic', size: 10 },
    ]) expect(checkPicture(f)).toEqual({ ok: false, reason: REFUSED })
  })
})

describe('pictureName', () => {
  it('a pasted bitmap is named by day and clock', () => {
    expect(pictureName({ name: 'image.png', type: 'image/png' }, true, NOW, [])).toBe('skjaskot-2026-12-08-1432.png')
    expect(pictureName({ name: '', type: 'image/jpeg' }, true, new Date(2026, 0, 5, 9, 7), [])).toBe('skjaskot-2026-01-05-0907.jpg')
  })
  it('a second one in the same minute gets a number', () => {
    const f = { name: 'image.png', type: 'image/png' }
    expect(pictureName(f, true, NOW, ['skjaskot-2026-12-08-1432.png'])).toBe('skjaskot-2026-12-08-1432-2.png')
    expect(pictureName(f, true, NOW, ['skjaskot-2026-12-08-1432.png', 'skjaskot-2026-12-08-1432-2.png'])).toBe('skjaskot-2026-12-08-1432-3.png')
  })
  it('a pasted file with a name of its own keeps it', () => {
    const f = { name: 'Teikning af eldhúsi.jpg', type: 'image/jpeg' }
    expect(pictureName(f, true, NOW, [])).toBe('Teikning af eldhúsi.jpg')
  })
  it('a chosen file keeps its name', () => {
    const f = { name: 'image.png', type: 'image/png' }
    expect(pictureName(f, false, NOW, [])).toBe('image.png')
    expect(pictureName(f, false, NOW, ['image.png'])).toBe('image.png')
  })
  it('a name over 180 characters is replaced', () => {
    expect(pictureName({ name: 'x'.repeat(181) + '.png', type: 'image/png' }, false, NOW, [])).toBe('skjaskot-2026-12-08-1432.png')
  })
})

describe('takePictures', () => {
  it('a good picture is taken under its name', () => {
    expect(takePictures([], [png()], false, NOW)).toEqual({ taken: [{ index: 0, name: 'a.png' }], error: null })
  })
  it('the fifth picture is refused', () => {
    expect(takePictures(['1', '2', '3'], [png({ name: 'x.png' }), png({ name: 'y.png' })], false, NOW)).toEqual({
      taken: [{ index: 0, name: 'x.png' }], error: 'Mest 4 myndir í einum skilaboðum.',
    })
  })
  it('a refused file takes no place', () => {
    expect(takePictures(['1', '2', '3'], [{ name: 'a.pdf', type: 'application/pdf', size: 10 }, png()], false, NOW)).toEqual({
      taken: [{ index: 1, name: 'a.png' }], error: REFUSED,
    })
  })
  it('two bitmaps pasted at once get two names', () => {
    const bmp = { name: 'image.png', type: 'image/png', size: 10 }
    const r = takePictures([], [bmp, bmp], true, NOW)
    expect(r.taken.map((t) => t.name)).toEqual(['skjaskot-2026-12-08-1432.png', 'skjaskot-2026-12-08-1432-2.png'])
  })
})

describe('pasteTakes', () => {
  it('a paste with only a picture takes it', () => {
    expect(pasteTakes('', [png()])).toHaveLength(1)
  })
  it('a paste that carries text is a text paste', () => {
    expect(pasteTakes('Halló', [png()])).toEqual([])
    expect(pasteTakes('  ', [png()])).toHaveLength(1)
  })
  it('a pasted file that is no image is left to the browser', () => {
    expect(pasteTakes('', [{ type: 'application/pdf' }])).toEqual([])
    expect(pasteTakes('', [{ type: 'image/bmp' }])).toHaveLength(1)
  })
})

describe('urlsToAsk', () => {
  it('a path never asked is asked, once', () => {
    expect(urlsToAsk(['a', 'b', 'a'], new Map(), 0)).toEqual(['a', 'b'])
  })
  it('a url older than the reuse time is asked again', () => {
    const have = new Map([['a', { at: 1000 }]])
    expect(urlsToAsk(['a'], have, 1000 + PICTURE_URL_REUSE_MS)).toEqual([])
    expect(urlsToAsk(['a'], have, 1000 + PICTURE_URL_REUSE_MS + 1)).toEqual(['a'])
  })
})
