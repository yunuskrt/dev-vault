import { describe, expect, it } from 'vitest'

import { formatDate } from '@/lib/format'

describe('formatDate', () => {
  it('writes a short month, the day without a zero, and the year', () => {
    expect(formatDate('2026-07-02T12:00:00Z')).toBe('Jul 2, 2026')
  })
})
