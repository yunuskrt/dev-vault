'use client'

import { useEffect, useRef, useState } from 'react'

import { MIN_QUERY_LENGTH } from '@/lib/search/limits'
import type {
  ItemSearchState,
  SearchResponse,
  SearchResult,
} from '@/types/search'

const DEBOUNCE_MS = 150
const SLOW_MS = 300
export const SEARCH_FAILED = 'Search failed. Try again.'

type OnAnswer = (results: SearchResult[]) => void

type Pending = {
  controller: AbortController
  timers: number[]
  // Enter came before the answer. Typing on drops it with the rest
  onAnswer?: OnAnswer
}

const fetchResults = async (
  query: string,
  signal: AbortSignal,
): Promise<ItemSearchState> => {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
    signal,
  })
  const body = (await response.json()) as SearchResponse

  if ('results' in body) return { status: 'done', query, results: body.results }

  // Only the vault's own message is written for the user
  const message = response.status === 503 ? body.error : SEARCH_FAILED
  return { status: 'error', message }
}

// Called on every change; only the newest query's answer is shown
export const useItemSearch = () => {
  const [state, setState] = useState<ItemSearchState>({ status: 'idle' })
  const pending = useRef<Pending | null>(null)

  const cancel = () => {
    pending.current?.timers.forEach((timer) => window.clearTimeout(timer))
    pending.current?.controller.abort()
    pending.current = null
  }

  useEffect(() => cancel, [])

  const run = async (query: string, signal: AbortSignal) => {
    let next: ItemSearchState
    try {
      next = await fetchResults(query, signal)
    } catch {
      next = { status: 'error', message: SEARCH_FAILED }
    }
    // The answer of a query typed over is dropped, even if it is done
    if (signal.aborted) return

    const onAnswer = pending.current?.onAnswer
    cancel()
    setState(next)
    if (next.status === 'done') onAnswer?.(next.results)
  }

  const search = (query: string) => {
    cancel()
    const text = query.trim()

    if (text.length < MIN_QUERY_LENGTH) {
      setState({ status: 'idle' })
      return
    }

    const controller = new AbortController()
    const slow = window.setTimeout(() => {
      setState((s) => (s.status === 'waiting' ? { status: 'slow' } : s))
    }, SLOW_MS)
    const start = window.setTimeout(() => {
      void run(text, controller.signal)
    }, DEBOUNCE_MS)

    pending.current = { controller, timers: [slow, start] }
    // Results already shown stay until the new ones come
    setState((s) => (s.status === 'done' ? s : { status: 'waiting' }))
  }

  // False when the results on screen already belong to what was typed
  const waitForAnswer = (onAnswer: OnAnswer): boolean => {
    if (!pending.current) return false

    pending.current.onAnswer = onAnswer
    return true
  }

  const stopWaiting = () => {
    if (pending.current) pending.current.onAnswer = undefined
  }

  return { state, search, waitForAnswer, stopWaiting }
}
