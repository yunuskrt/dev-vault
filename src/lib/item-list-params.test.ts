import { afterEach, describe, expect, it, vi } from 'vitest'

import { parseItemSort, withItemSort } from '@/lib/item-list-params'
import { DEFAULT_ITEM_SORT, ITEM_SORT_OPTIONS } from '@/lib/item-sort'

describe('parseItemSort', () => {
  it('takes every sort in the list', () => {
    for (const { id } of ITEM_SORT_OPTIONS) {
      expect(parseItemSort(id)).toBe(id)
    }
  })

  it.each([undefined, '', 'x', 'NAME-ASC', 'constructor'])(
    'takes %s for the default',
    (value) => {
      expect(parseItemSort(value)).toBe(DEFAULT_ITEM_SORT)
    },
  )

  it('takes the first of several', () => {
    expect(parseItemSort(['name-desc', 'pinned'])).toBe('name-desc')
    expect(parseItemSort(['x', 'pinned'])).toBe(DEFAULT_ITEM_SORT)
    expect(parseItemSort([])).toBe(DEFAULT_ITEM_SORT)
  })
})

describe('withItemSort', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sets one sort and keeps the rest', () => {
    expect(withItemSort('', 'pinned')).toBe('?sort=pinned')
    expect(withItemSort('?sort=x&a=1&sort=y', 'pinned')).toBe(
      '?sort=pinned&a=1',
    )
  })

  it('leaves the default out', () => {
    expect(withItemSort('?sort=pinned', DEFAULT_ITEM_SORT)).toBe('')
    expect(withItemSort('?sort=pinned&a=1', DEFAULT_ITEM_SORT)).toBe('?a=1')
  })

  it('works in a browser without `URLSearchParams.size`', () => {
    vi.spyOn(URLSearchParams.prototype, 'size', 'get').mockReturnValue(
      undefined as unknown as number,
    )

    expect(withItemSort('', 'pinned')).toBe('?sort=pinned')
  })
})
