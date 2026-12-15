import { describe, expect, it } from 'vitest'

import { sortItems, type ItemSortId } from '@/lib/item-sort'

const item = (
  title: string,
  day: number,
  flags: { pinned?: boolean; favorite?: boolean } = {},
) => ({
  id: title,
  title,
  updatedAt: `2026-01-0${day}T00:00:00Z`,
  pinned: false,
  favorite: false,
  ...flags,
})

const ITEMS = [
  item('banana', 2, { pinned: true }),
  item('Çay', 4),
  item('Apple', 1, { favorite: true }),
  item('date', 3, { pinned: true, favorite: true }),
]

describe('sortItems', () => {
  it.each<[ItemSortId, string[]]>([
    ['recent', ['Çay', 'date', 'banana', 'Apple']],
    ['name-asc', ['Apple', 'banana', 'Çay', 'date']],
    ['name-desc', ['date', 'Çay', 'banana', 'Apple']],
    ['pinned', ['date', 'banana', 'Çay', 'Apple']],
    ['favorites', ['date', 'Apple', 'Çay', 'banana']],
  ])('sorts by %s', (sort, titles) => {
    expect(sortItems(ITEMS, sort).map(({ title }) => title)).toEqual(titles)
  })

  it('leaves the given list as it was', () => {
    const before = [...ITEMS]
    sortItems(ITEMS, 'name-asc')

    expect(ITEMS).toEqual(before)
  })
})
