'use client'

import { useEffect } from 'react'
import { markUnsaved } from '@/lib/unsaved-input'

// The browser asks its own question before the tab closes or reloads
export const useLeaveWarning = (isActive: boolean): void => {
  useEffect(() => {
    if (!isActive) return

    // Also holds back a refresh when the user comes back to the tab
    const release = markUnsaved()
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Chrome and Edge before 119 ask only when this is truthy
      event.returnValue = true
    }

    window.addEventListener('beforeunload', warn)
    return () => {
      release()
      window.removeEventListener('beforeunload', warn)
    }
  }, [isActive])
}
