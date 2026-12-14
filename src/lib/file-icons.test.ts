import { describe, expect, it } from 'vitest'

import { FILE_ICONS, fileKind } from '@/lib/file-icons'

describe('fileKind', () => {
  it.each([
    ['cv.pdf', 'text'],
    ['readme.md', 'text'],
    ['data.CSV', 'spreadsheet'],
    ['backup.tar.gz', 'archive'],
    ['photo.heic', 'image'],
    ['logo.svg', 'image'],
    ['talk.mp4', 'video'],
    ['talk.mp3', 'audio'],
    ['index.ts', 'code'],
    ['Dockerfile', 'code'],
    ['thing.xyz', 'other'],
    ['LICENSE', 'other'],
  ])('takes %s for %s', (name, kind) => {
    expect(fileKind(name)).toBe(kind)
  })

  it('has an icon of its own for every kind', () => {
    const icons = Object.values(FILE_ICONS)
    expect(icons.every(Boolean)).toBe(true)
    expect(new Set(icons).size).toBe(icons.length)
  })
})
