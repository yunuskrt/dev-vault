'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { focusMain } from '@/lib/focus-main'

// Removing a favorite or a pin can remove the card under the focus
export const useCardFocus = (): RefObject<HTMLDivElement | null> => {
  const card = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = card.current

    return () => {
      if (element?.contains(document.activeElement)) focusMain()
    }
  }, [])

  return card
}
