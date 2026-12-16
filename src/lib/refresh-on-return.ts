// Focus and visibility often come together, and one refresh is enough
export const REFRESH_GAP_MS = 2000

type ReturnState = {
  now: number
  // Null before the first refresh
  lastRefresh: number | null
  isActionRunning: boolean
  hasUnsavedInput: boolean
  isNavigating: boolean
}

export const canRefreshOnReturn = ({
  now,
  lastRefresh,
  isActionRunning,
  hasUnsavedInput,
  isNavigating,
}: ReturnState): boolean => {
  if (lastRefresh !== null && now - lastRefresh < REFRESH_GAP_MS) return false

  return !isActionRunning && !hasUnsavedInput && !isNavigating
}
