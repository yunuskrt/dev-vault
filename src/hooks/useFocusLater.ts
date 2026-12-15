'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

// Focuses an element by id once a render has put it on the page
export const useFocusLater = (pendingRef: RefObject<string | null>) => {
  useEffect(() => {
    const id = pendingRef.current
    const element = id === null ? null : document.getElementById(id)
    if (!element) return

    element.focus()
    pendingRef.current = null
  })

  return (id: string) => {
    pendingRef.current = id
  }
}
