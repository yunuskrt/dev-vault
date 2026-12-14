import { describe, expect, it } from 'vitest'

import {
  contentTypeFor,
  IMAGE_ACCEPT,
  isBinaryFile,
  isImageFile,
} from '@/lib/file-types'

describe('contentTypeFor', () => {
  it('maps known extensions', () => {
    expect(contentTypeFor('images/diagram.png')).toBe('image/png')
    expect(contentTypeFor('a/b/PHOTO.JPEG')).toBe('image/jpeg')
    expect(contentTypeFor('files/notes.md')).toBe(
      'text/markdown; charset=utf-8',
    )
  })

  it('falls back to a type the browser will not execute', () => {
    // An unknown type must be downloaded, not shown
    expect(contentTypeFor('files/thing.xyz')).toBe('application/octet-stream')
    expect(contentTypeFor('files/noextension')).toBe('application/octet-stream')
    expect(contentTypeFor('files/page.html')).toBe('application/octet-stream')
    expect(contentTypeFor('files/.png')).toBe('application/octet-stream')
    expect(contentTypeFor('a.png/b')).toBe('application/octet-stream')
  })
})

describe('isImageFile', () => {
  it.each(['a.png', 'a.JPG', 'a.b.webp', 'icon.ico', 'logo.svg', 'a.avif'])(
    'accepts %s',
    (name) => {
      expect(isImageFile(name)).toBe(true)
    },
  )

  // No browser but Safari shows HEIC
  it.each(['a.heic', 'a.txt', 'png', '.png', 'a.png.zip', 'a.constructor'])(
    'refuses %s',
    (name) => {
      expect(isImageFile(name)).toBe(false)
    },
  )
})

describe('IMAGE_ACCEPT', () => {
  it('offers exactly what is accepted, and the server shows as an image', () => {
    const endings = IMAGE_ACCEPT.split(',')

    expect(endings).toHaveLength(8)
    for (const ending of endings) {
      expect(isImageFile(`a${ending}`)).toBe(true)
      expect(contentTypeFor(`a${ending}`)).toMatch(/^image\//)
    }
  })
})

describe('isBinaryFile', () => {
  it('knows the files that need no reading to tell', () => {
    expect(['a.png', 'a.PDF', 'a.zip'].every(isBinaryFile)).toBe(true)
    expect(['a.svg', 'a.txt', 'a.xyz', 'a'].some(isBinaryFile)).toBe(false)
  })
})
