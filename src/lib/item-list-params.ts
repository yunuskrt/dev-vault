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

// Not `params.size`, which Safari 16.4 and Chrome 111 don't have
const toSearch = (params: URLSearchParams): string => {
  const query = params.toString()
  return query ? `?${query}` : ''
}

// Back on page 1, and the rest stays. Empty when nothing is left
export const withItemSort = (search: string, sort: ItemSortId): string => {
  const params = new URLSearchParams(search)
  params.delete('page')
  if (sort === DEFAULT_ITEM_SORT) params.delete('sort')
  else params.set('sort', sort)

  return toSearch(params)
}

// Without the open item, which belongs to the page it was opened on
export const withPage = (search: string, page: number): string => {
  const params = new URLSearchParams(search)
  params.delete('item')
  if (page === 1) params.delete('page')
  else params.set('page', String(page))

  return toSearch(params)
}

export const PAGE_SIZES = [25, 50, 100] as const

export type PageSize = (typeof PAGE_SIZES)[number]

export const DEFAULT_PAGE_SIZE: PageSize = 25

export const PAGE_SIZE_COOKIE = 'devvault-page-size'

export const parsePage = (value: SearchParam): number => {
  const wanted = firstParam(value) ?? ''

  return /^\d+$/.test(wanted) ? Math.max(Number(wanted), 1) : 1
}

export const parsePageSize = (value: string | undefined): PageSize =>
  PAGE_SIZES.find((size) => String(size) === value) ?? DEFAULT_PAGE_SIZE

export type Page<T> = {
  items: T[]
  page: number
  pageCount: number
  // Of the whole list, not only this page
  total: number
  // For example `26–50`
  range: string
}

// A page past the end gives the last one, so a delete never empties it
export const paginate = <T>(
  items: readonly T[],
  wantedPage: number,
  size: PageSize,
): Page<T> => {
  const total = items.length
  const pageCount = Math.max(Math.ceil(total / size), 1)
  const page = Math.min(wantedPage, pageCount)
  const start = (page - 1) * size
  const end = Math.min(start + size, total)
  const first = Math.min(start + 1, total)

  return {
    items: items.slice(start, end),
    page,
    pageCount,
    total,
    range: first === end ? String(end) : `${first}–${end}`,
  }
}
