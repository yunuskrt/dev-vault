import { afterEach, describe, expect, it, vi } from 'vitest'

import { itemHref, openItem, pushItem } from '@/hooks/useItemParam'

// The browser's history, reduced to what `openItem` uses
const stubWindow = (search: string, state: unknown = null) => {
  const history = { state, pushState: vi.fn(), replaceState: vi.fn() }
  const location = { pathname: '/items/note', search }
  vi.stubGlobal('window', { location, history })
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

  it('keeps the rest of the address and replaces an old item', () => {
    expect(itemHref('b', '?item=a&sort=pinned&item=c')).toBe(
      '?sort=pinned&item=b',
    )
  })

  // The drawer finds a card by its address, whatever was open before
  it('is the same with and without an open item', () => {
    expect(itemHref('b', '?item=a&sort=pinned')).toBe(
      itemHref('b', '?sort=pinned'),
    )
  })

  it('keeps nothing when it is not told what to keep', () => {
    stubWindow('?sort=pinned')

    expect(itemHref('b')).toBe('?item=b')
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

  it('keeps the sort of the list', () => {
    const history = stubWindow('?sort=pinned')
    openItem('a')

    expect(history.pushState).toHaveBeenCalledExactlyOnceWith(
      { isItemEntry: true },
      '',
      '?sort=pinned&item=a',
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

describe('pushItem', () => {
  const href = '/items/note?page=2&item=a'

  it('asks the server for the same page with the item', () => {
    stubWindow('?page=2')
    const router = { push: vi.fn(), replace: vi.fn() }
    pushItem(router, 'a')

    expect(router.push).toHaveBeenCalledExactlyOnceWith(href, {
      scroll: false,
    })
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('replaces the entry when an item is already open', () => {
    stubWindow('?page=2&item=b')
    const router = { push: vi.fn(), replace: vi.fn() }
    pushItem(router, 'a')

    expect(router.replace).toHaveBeenCalledExactlyOnceWith(href, {
      scroll: false,
    })
    expect(router.push).not.toHaveBeenCalled()
  })
})
