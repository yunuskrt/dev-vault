import { describe, expect, it } from 'vitest'

import { markedParts } from '@/lib/search/marks'

const show = (text: string, ranges: [number, number][]): string =>
  markedParts(text, ranges)
    .map((part) => (part.isMarked ? `[${part.text}]` : part.text))
    .join('')

describe('markedParts', () => {
  it('marks each range and keeps the text between', () => {
    expect(
      show('Docker networking notes', [
        [0, 6],
        [7, 17],
      ]),
    ).toBe('[Docker] [networking] notes')
  })

  it('gives the whole text unmarked without ranges', () => {
    expect(markedParts('Plain', [])).toEqual([
      { text: 'Plain', isMarked: false },
    ])
  })

  it('sorts ranges, cuts overlaps and skips empty ones', () => {
    expect(
      show('abcdef', [
        [4, 6],
        [0, 2],
        [1, 3],
        [3, 3],
      ]),
    ).toBe('[ab][c]d[ef]')
  })

  it('cuts a range that runs past the end', () => {
    expect(
      show('short', [
        [3, 99],
        [50, 60],
      ]),
    ).toBe('sho[rt]')
  })

  it('leaves out a range wholly past the end', () => {
    expect(markedParts('short', [[50, 60]])).toEqual([
      { text: 'short', isMarked: false },
    ])
  })

  it('loses no character of the text', () => {
    const text = 'İstanbul ofisi, göl kenarı'
    const joined = markedParts(text, [
      [0, 8],
      [16, 19],
    ])
      .map((part) => part.text)
      .join('')

    expect(joined).toBe(text)
  })
})
