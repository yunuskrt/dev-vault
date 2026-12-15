// No vault imports: client components use this file

import {
  DEFAULT_ITEM_SORT,
  ITEM_SORT_OPTIONS,
  type ItemSortId,
} from '@/lib/item-sort'

export type SearchParam = string | string[] | undefined

// The browser's `searchParams.get` takes the first one too
export const firstParam = (value: SearchParam): string | undefined =>
  Array.isArray(value) ? value[0] : value

export const parseItemSort = (value: SearchParam): ItemSortId => {
  const wanted = firstParam(value)
  const option = ITEM_SORT_OPTIONS.find(({ id }) => id === wanted)

  return option?.id ?? DEFAULT_ITEM_SORT
}

// The rest of the address stays. Empty when nothing is left
export const withItemSort = (search: string, sort: ItemSortId): string => {
  const params = new URLSearchParams(search)
  if (sort === DEFAULT_ITEM_SORT) params.delete('sort')
  else params.set('sort', sort)

  // Not `params.size`, which Safari 16.4 and Chrome 111 don't have
  const query = params.toString()
  return query ? `?${query}` : ''
}
