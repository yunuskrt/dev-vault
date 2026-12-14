'use client'

import { useEffect } from 'react'

// The browser asks its own question before the tab closes or reloads
export const useLeaveWarning = (isActive: boolean): void => {
  useEffect(() => {
    if (!isActive) return

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Chrome and Edge before 119 ask only when this is truthy
      event.returnValue = true
    }

    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isActive])
}
