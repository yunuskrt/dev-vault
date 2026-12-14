import { afterEach, describe, expect, it, vi } from 'vitest'

import { itemHref, openItem } from '@/hooks/useItemParam'

// The browser's history, reduced to what `openItem` uses
const stubWindow = (search: string, state: unknown = null) => {
  const history = { state, pushState: vi.fn(), replaceState: vi.fn() }
  vi.stubGlobal('window', { location: { search }, history })
  return history
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('itemHref', () => {
  it('encodes an id that was written by hand', () => {
    const href = itemHref('a & b/c#d')

    expect(href).not.toContain('#')
    expect(new URLSearchParams(href).get('item')).toBe('a & b/c#d')
  })
})

describe('openItem', () => {
  it('adds one history entry, marked as ours', () => {
    const history = stubWindow('')
    openItem('a')

    expect(history.pushState).toHaveBeenCalledExactlyOnceWith(
      { isItemEntry: true },
      '',
      '?item=a',
    )
  })

  // With a second entry, closing would go back to an open item
  it('replaces the entry when an item is already open', () => {
    const history = stubWindow('?item=a', { isItemEntry: true })
    openItem('a')

    expect(history.pushState).not.toHaveBeenCalled()
    expect(history.replaceState).toHaveBeenCalledExactlyOnceWith(
      { isItemEntry: true },
      '',
      '?item=a',
    )
  })

  it("doesn't mark an entry that came from a link", () => {
    const history = stubWindow('?item=a')
    openItem('b')

    expect(history.replaceState).toHaveBeenCalledExactlyOnceWith(
      { isItemEntry: false },
      '',
      '?item=b',
    )
  })
})
