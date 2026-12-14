'use client'

import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'

const ITEM_PARAM = 'item'

export const itemHref = (id: string): string =>
  `?${new URLSearchParams({ [ITEM_PARAM]: id })}`

// Marks the history entry, so closing knows it can go back from it
type ItemHistoryState = { isItemEntry?: boolean } | null

const isItemEntry = (): boolean =>
  Boolean((window.history.state as ItemHistoryState)?.isItemEntry)

export const openItem = (id: string): void => {
  const isOpen = new URLSearchParams(window.location.search).has(ITEM_PARAM)

  // A double click opens twice, and closing must not land on the first
  if (isOpen) {
    const state = { isItemEntry: isItemEntry() }
    window.history.replaceState(state, '', itemHref(id))
  } else {
    window.history.pushState({ isItemEntry: true }, '', itemHref(id))
  }
}

const removeItemParam = (): void => {
  const url = new URL(window.location.href)
  url.searchParams.delete(ITEM_PARAM)
  window.history.replaceState(null, '', url)
}

type ItemParam = {
  // Null when no item is open
  itemId: string | null
  closeItem: () => void
}

export const useItemParam = (): ItemParam => {
  const itemId = useSearchParams().get(ITEM_PARAM) || null
  const isGoingBack = useRef(false)
  const wasItemEntry = useRef(false)

  // On every render, as a refresh removes the mark from the entry
  useEffect(() => {
    if (itemId !== null && wasItemEntry.current && !isItemEntry()) {
      const state = { ...window.history.state, isItemEntry: true }
      window.history.replaceState(state, '')
    }
    wasItemEntry.current = itemId !== null && isItemEntry()
  })

  const closeItem = () => {
    // Going back takes a moment, and a second Escape would leave the page
    if (isGoingBack.current) return

    if (isItemEntry()) {
      isGoingBack.current = true
      window.addEventListener(
        'popstate',
        () => {
          isGoingBack.current = false
        },
        { once: true },
      )
      window.history.back()
    } else {
      removeItemParam()
    }
  }

  return { itemId, closeItem }
}
