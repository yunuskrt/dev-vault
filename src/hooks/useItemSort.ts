'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useNavigate } from '@/hooks/useNavigate'
import { parseItemSort, withItemSort, type Page } from '@/lib/item-list-params'
import type { ItemSortId } from '@/lib/item-sort'

type ItemSort<T> = {
  // The new choice shows at once, the list when the server answers
  shownSort: ItemSortId
  shownList: Page<T>
  isSorting: boolean
  changeSort: (next: ItemSortId) => void
}

// Why it isn't only in the address: code-notes.md § Navigation
export const useItemSort = <T>(
  list: Page<T>,
  // The order of `list`
  sort: ItemSortId,
): ItemSort<T> => {
  const { replace, pending } = useNavigate()
  const searchParams = useSearchParams()
  // Null when the list has the order that the user chose last
  const [chosen, setChosen] = useState<ItemSortId | null>(null)
  // In the chosen order, for when closing the drawer brings the old one back
  const [sortedList, setSortedList] = useState<Page<T> | null>(null)
  // Where it was chosen, and where closing the drawer comes back to
  const chosenAt = useRef('')

  // A link wins over the sort. An item from a search has no source
  const clicked = pending?.source
  const isLinkClicked = clicked !== undefined && clicked !== 'sort'
  if (chosen !== null && isLinkClicked) setChosen(null)

  if (chosen === sort) {
    // Going back changes the address first, and the list a moment later
    const addressSort = parseItemSort(searchParams.get('sort') ?? undefined)

    // Below an open item, the page to go back to still has the old order
    if (!searchParams.has('item') && addressSort === chosen) setChosen(null)
    else if (sortedList !== list) setSortedList(list)
  }

  const load = (next: ItemSortId) => {
    const { pathname, search } = window.location

    replace(`${pathname}${withItemSort(search, next)}`, {
      scroll: false,
      source: 'sort',
      onUnreachable: () => setChosen(null),
    })
  }

  // A card that opens drops a list that still loads, so it loads again
  const loadAgain = useEffectEvent(load)
  const isLoading = pending !== null

  useEffect(() => {
    if (chosen !== null && chosen !== sort && !isLoading) loadAgain(chosen)
  }, [chosen, sort, isLoading])

  // Back wins too, unless it only closes the drawer
  useEffect(() => {
    const forget = () => {
      const { pathname, search } = window.location
      if (pathname + search !== chosenAt.current) setChosen(null)
    }

    window.addEventListener('popstate', forget)
    return () => window.removeEventListener('popstate', forget)
  }, [])

  const changeSort = (next: ItemSortId) => {
    chosenAt.current = window.location.pathname + window.location.search
    setSortedList(null)
    setChosen(next)
    load(next)
  }

  const isOldOrder = chosen !== null && chosen !== sort

  return {
    shownSort: chosen ?? sort,
    shownList: (isOldOrder && sortedList) || list,
    isSorting: isOldOrder && sortedList === null,
    changeSort,
  }
}
