'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

const USER_INPUT = ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const

// Scrolls a new part into view, and again while its content still loads
export const useShowOnArrival = (ref: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const element = ref.current
    // Never move the page under someone who is typing
    const isTyping = document.activeElement instanceof HTMLInputElement
    if (!element || isTyping) return

    const observer = new ResizeObserver(() =>
      element.scrollIntoView({ block: 'nearest' }),
    )
    observer.observe(element)

    // From the first scroll, tap or key on, the user decides
    const stop = () => observer.disconnect()
    const options = { capture: true, passive: true, once: true }
    for (const name of USER_INPUT) window.addEventListener(name, stop, options)

    return () => {
      stop()
      for (const name of USER_INPUT) {
        window.removeEventListener(name, stop, options)
      }
    }
  }, [ref])
}
