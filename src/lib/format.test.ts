import { describe, expect, it } from 'vitest'

import { formatDate, formatFileSize } from '@/lib/format'

describe('formatDate', () => {
  it('writes a short month, the day without a zero, and the year', () => {
    expect(formatDate('2026-07-02T12:00:00Z')).toBe('Jul 2, 2026')
  })
})

describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [1536, '1.5 KB'],
    [1024 * 1024 - 1, '1 MB'],
    [25 * 1024 * 1024, '25 MB'],
    [5 * 1024 ** 4, '5120 GB'],
  ])('writes %i bytes as %s', (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text)
  })
})
