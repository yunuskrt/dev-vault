'use client'

import { useEffect, useRef } from 'react'

// A dialog moves focus to itself when the focused button is removed
const isFocusLost = (trigger: HTMLElement): boolean => {
  const active = document.activeElement
  return !active || active === document.body || active.contains(trigger)
}

// The trigger is disabled while it runs, so Cancel takes the focus
export const useRunFocus = (
  isRunning: boolean,
  triggerId: string,
  cancelId: string,
) => {
  const wasRunning = useRef(false)

  useEffect(() => {
    const trigger = document.getElementById(triggerId)

    if (isRunning) document.getElementById(cancelId)?.focus()
    else if (wasRunning.current && trigger && isFocusLost(trigger)) {
      trigger.focus()
    }
    wasRunning.current = isRunning
  }, [isRunning, triggerId, cancelId])
}
