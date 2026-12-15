import { describe, expect, it } from 'vitest'

import { cancelNavigation, startNavigation } from '@/lib/latest-navigation'

describe('startNavigation', () => {
  it('cancels the one before, and not itself', () => {
    const first = startNavigation()
    expect(first.aborted).toBe(false)

    const second = startNavigation()
    expect(first.aborted).toBe(true)
    expect(second.aborted).toBe(false)
  })
})

describe('cancelNavigation', () => {
  it('cancels the latest one, and the next one still works', () => {
    const signal = startNavigation()
    cancelNavigation()

    expect(signal.aborted).toBe(true)
    expect(startNavigation().aborted).toBe(false)
  })
})
