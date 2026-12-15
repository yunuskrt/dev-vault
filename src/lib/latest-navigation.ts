let current: AbortController | null = null

// For when the user has gone somewhere else in the meantime
export const cancelNavigation = (): void => current?.abort()

// Cancels the one before, so the signal of an older click is aborted
export const startNavigation = (): AbortSignal => {
  cancelNavigation()
  current = new AbortController()

  return current.signal
}
