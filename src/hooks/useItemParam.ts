'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

const ITEM_PARAM = 'item'

// Keeps the rest of `search`, such as the sort of the list
export const itemHref = (
  id: string,
  search: URLSearchParams | string = '',
): string => {
  const params = new URLSearchParams(search)
  params.delete(ITEM_PARAM)
  params.append(ITEM_PARAM, id)

  return `?${params}`
}

// Marks the history entry, so closing knows it can go back from it
type ItemHistoryState = { isItemEntry?: boolean } | null

const listeners = new Set<() => void>()

const notify = (): void => listeners.forEach((listener) => listener())

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  window.addEventListener('popstate', listener)

  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

const readItemId = (): string | null =>
  new URLSearchParams(window.location.search).get(ITEM_PARAM) || null

export const isItemOpen = (id: string): boolean => readItemId() === id

const isItemEntry = (): boolean =>
  Boolean((window.history.state as ItemHistoryState)?.isItemEntry)

export const openItem = (id: string): void => {
  const href = itemHref(id, window.location.search)

  // A double click opens twice, and closing must not land on the first
  if (readItemId() !== null) {
    const state = { isItemEntry: isItemEntry() }
    window.history.replaceState(state, '', href)
  } else {
    window.history.pushState({ isItemEntry: true }, '', href)
  }

  notify()
}

const removeItemParam = (): void => {
  const url = new URL(window.location.href)
  url.searchParams.delete(ITEM_PARAM)
  window.history.replaceState(null, '', url)
  notify()
}

type ItemParam = {
  // Null when no item is open
  itemId: string | null
  // With an id, only when that item is still the open one
  closeItem: (onlyId?: string) => void
}

export const useItemParam = (): ItemParam => {
  // Only for the server: it falls behind the address while an action runs
  const serverItemId = useSearchParams().get(ITEM_PARAM) || null
  // Back changes the address first, and the page only after the action
  const pathname = usePathname()
  const itemId = useSyncExternalStore(
    subscribe,
    () => (window.location.pathname === pathname ? readItemId() : null),
    () => serverItemId,
  )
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

  const closeItem = (onlyId?: string) => {
    if (onlyId !== undefined && !isItemOpen(onlyId)) return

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
