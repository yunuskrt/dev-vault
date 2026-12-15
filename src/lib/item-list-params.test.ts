import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  paginate,
  parseItemSort,
  parsePage,
  parsePageSize,
  withItemSort,
  withPage,
} from '@/lib/item-list-params'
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

  it('goes back to page 1', () => {
    expect(withItemSort('?page=3&a=1', 'pinned')).toBe('?a=1&sort=pinned')
    expect(withItemSort('?page=3', DEFAULT_ITEM_SORT)).toBe('')
  })

  // A card can open while the new order still loads
  it('keeps the open item', () => {
    expect(withItemSort('?sort=oldest&page=2&item=a', 'pinned')).toBe(
      '?sort=pinned&item=a',
    )
    expect(withItemSort('?sort=pinned&item=a', DEFAULT_ITEM_SORT)).toBe(
      '?item=a',
    )
  })

  it('works in a browser without `URLSearchParams.size`', () => {
    vi.spyOn(URLSearchParams.prototype, 'size', 'get').mockReturnValue(
      undefined as unknown as number,
    )

    expect(withItemSort('', 'pinned')).toBe('?sort=pinned')
  })
})

describe('withPage', () => {
  it('sets one page, keeps the sort and drops the open item', () => {
    expect(withPage('', 2)).toBe('?page=2')
    expect(withPage('?page=9&sort=pinned&item=a&page=8', 2)).toBe(
      '?page=2&sort=pinned',
    )
  })

  it('leaves page 1 out', () => {
    expect(withPage('?page=2', 1)).toBe('')
    expect(withPage('?sort=pinned&page=2&item=a', 1)).toBe('?sort=pinned')
  })
})

describe('parsePage', () => {
  it('takes a whole number from 1', () => {
    expect(parsePage('1')).toBe(1)
    expect(parsePage('12')).toBe(12)
    expect(parsePage(['3', '4'])).toBe(3)
  })

  it.each([undefined, '', '0', '-1', '1.5', '1e3', ' 2', '2x', 'abc'])(
    'takes %s for page 1',
    (value) => {
      expect(parsePage(value)).toBe(1)
    },
  )
})

describe('parsePageSize', () => {
  it('takes every size in the list', () => {
    for (const size of PAGE_SIZES) {
      expect(parsePageSize(String(size))).toBe(size)
    }
  })

  it.each([undefined, '', '0', '24', '050', '1e2', '1000', 'abc'])(
    'takes %s for the default',
    (value) => {
      expect(parsePageSize(value)).toBe(DEFAULT_PAGE_SIZE)
    },
  )
})

describe('paginate', () => {
  const list = (length: number) => Array.from({ length }, (_, i) => i + 1)

  it('gives an empty list one empty page', () => {
    expect(paginate([], 1, 25)).toEqual({
      items: [],
      page: 1,
      pageCount: 1,
      total: 0,
      range: '0',
    })
  })

  it('cuts a page out of the middle', () => {
    expect(paginate(list(160), 2, 25)).toEqual({
      items: list(50).slice(25),
      page: 2,
      pageCount: 7,
      total: 160,
      range: '26–50',
    })
  })

  it('adds no empty page after an exact multiple', () => {
    const { items, pageCount, range } = paginate(list(100), 2, 50)

    expect(items).toHaveLength(50)
    expect(pageCount).toBe(2)
    expect(range).toBe('51–100')
  })

  it('gives a last page that isn’t full', () => {
    const { items, range } = paginate(list(130), 2, 100)

    expect(items).toEqual(list(130).slice(100))
    expect(range).toBe('101–130')
  })

  it('names one item, not a range of one', () => {
    expect(paginate(list(26), 2, 25).range).toBe('26')
  })

  it.each([3, 99, Infinity])('gives the last page for page %s', (page) => {
    const result = paginate(list(30), page, 25)

    expect(result.page).toBe(2)
    expect(result.items).toEqual([26, 27, 28, 29, 30])
  })

  it('puts every item on exactly one page', () => {
    for (const size of PAGE_SIZES) {
      const { pageCount } = paginate(list(130), 1, size)
      const pages = list(pageCount).map(
        (page) => paginate(list(130), page, size).items,
      )

      expect(pages.flat()).toEqual(list(130))
    }
  })
})
