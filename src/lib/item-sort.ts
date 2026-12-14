// No vault imports: client components use this file

import { byTextAsc, byUpdatedAtDesc } from '@/lib/sort-utils'

type SortableItem = {
  // Only to settle equal dates
  id: string
  title: string
  updatedAt: string
  pinned: boolean
  favorite: boolean
}

export const ITEM_SORT_OPTIONS = [
  { id: 'recent', label: 'Recently updated' },
  { id: 'name-asc', label: 'Name A–Z' },
  { id: 'name-desc', label: 'Name Z–A' },
  { id: 'pinned', label: 'Pinned first' },
  { id: 'favorites', label: 'Favorites first' },
] as const

export type ItemSortId = (typeof ITEM_SORT_OPTIONS)[number]['id']

export const DEFAULT_ITEM_SORT: ItemSortId = 'recent'

const byTitleAsc = (a: SortableItem, b: SortableItem) =>
  byTextAsc(a.title, b.title)

// Moves flagged items to the top, and filters nothing out
const byFlag =
  (flag: 'pinned' | 'favorite') => (a: SortableItem, b: SortableItem) =>
    Number(b[flag]) - Number(a[flag]) || byUpdatedAtDesc(a, b)

const COMPARATORS: Record<
  ItemSortId,
  (a: SortableItem, b: SortableItem) => number
> = {
  recent: byUpdatedAtDesc,
  'name-asc': byTitleAsc,
  'name-desc': (a, b) => byTitleAsc(b, a),
  pinned: byFlag('pinned'),
  favorites: byFlag('favorite'),
}

export const sortItems = <T extends SortableItem>(
  items: readonly T[],
  sort: ItemSortId,
): T[] => [...items].sort(COMPARATORS[sort])
