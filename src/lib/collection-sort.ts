// No vault imports: client components use this file

import { byTextAsc, byUpdatedAtDesc } from '@/lib/sort-utils'

type SortableCollection = {
  // Only to settle equal dates
  id: string
  name: string
  updatedAt: string
  count: number
}

export const COLLECTION_SORT_OPTIONS = [
  { id: 'recent', label: 'Recently updated' },
  { id: 'name-asc', label: 'Name A–Z' },
  { id: 'name-desc', label: 'Name Z–A' },
  { id: 'count-desc', label: 'Most items' },
  { id: 'count-asc', label: 'Fewest items' },
] as const

export type CollectionSortId = (typeof COLLECTION_SORT_OPTIONS)[number]['id']

export const DEFAULT_COLLECTION_SORT: CollectionSortId = 'recent'

const byNameAsc = (a: SortableCollection, b: SortableCollection) =>
  byTextAsc(a.name, b.name)

// Equal counts are ordered by date
const byCountDesc = (a: SortableCollection, b: SortableCollection) =>
  b.count - a.count || byUpdatedAtDesc(a, b)

const COMPARATORS: Record<
  CollectionSortId,
  (a: SortableCollection, b: SortableCollection) => number
> = {
  recent: byUpdatedAtDesc,
  'name-asc': byNameAsc,
  'name-desc': (a, b) => byNameAsc(b, a),
  'count-desc': byCountDesc,
  'count-asc': (a, b) => a.count - b.count || byUpdatedAtDesc(a, b),
}

export const sortCollections = <T extends SortableCollection>(
  collections: readonly T[],
  sort: CollectionSortId,
): T[] => [...collections].sort(COMPARATORS[sort])
