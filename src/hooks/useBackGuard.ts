'use client'

import { useEffect, useRef } from 'react'

let onPopState: ((event: PopStateEvent) => void) | null = null

// Why: context/docs/code-notes.md § Back with unsaved changes
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (event) => onPopState?.(event))
}

type BackGuard = {
  // Lets the next Back through, for leaving after the user said yes
  release: () => void
}

export const useBackGuard = (
  isActive: boolean,
  onBack: () => void,
): BackGuard => {
  const entry = useRef<{ state: unknown; url: string } | null>(null)
  const isReleased = useRef(false)
  const handleBack = useRef(onBack)

  // After every render, as a refresh writes new data into the entry
  useEffect(() => {
    handleBack.current = onBack
    if (isActive && !isReleased.current) {
      entry.current = { state: window.history.state, url: location.href }
    }
  })

  useEffect(() => {
    if (!isActive) return

    isReleased.current = false
    entry.current = { state: window.history.state, url: location.href }

    const guard = (event: PopStateEvent) => {
      if (isReleased.current || !entry.current) return

      // Next.js and `useItemParam` listen later, so neither hears of it
      event.stopImmediatePropagation()
      window.history.pushState(entry.current.state, '', entry.current.url)
      handleBack.current()
    }

    onPopState = guard
    return () => {
      if (onPopState === guard) onPopState = null
    }
  }, [isActive])

  return {
    release: () => {
      isReleased.current = true
    },
  }
}
