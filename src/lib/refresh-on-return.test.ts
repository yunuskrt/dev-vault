import { describe, expect, it } from 'vitest'

import { canRefreshOnReturn, REFRESH_GAP_MS } from '@/lib/refresh-on-return'

const idle = {
  now: 10_000,
  lastRefresh: null,
  isActionRunning: false,
  hasUnsavedInput: false,
  isNavigating: false,
}

describe('canRefreshOnReturn', () => {
  it('refreshes when nothing else is going on', () => {
    expect(canRefreshOnReturn(idle)).toBe(true)
  })

  it('waits until the last refresh is far enough back', () => {
    const lastRefresh = idle.now - REFRESH_GAP_MS

    expect(canRefreshOnReturn({ ...idle, lastRefresh: lastRefresh + 1 })).toBe(
      false,
    )
    expect(canRefreshOnReturn({ ...idle, lastRefresh })).toBe(true)
  })

  it('waits for a running commit, sync or save', () => {
    expect(canRefreshOnReturn({ ...idle, isActionRunning: true })).toBe(false)
  })

  it('never refreshes over unsaved text', () => {
    expect(canRefreshOnReturn({ ...idle, hasUnsavedInput: true })).toBe(false)
  })

  it('leaves a page that still loads alone', () => {
    expect(canRefreshOnReturn({ ...idle, isNavigating: true })).toBe(false)
  })
})
