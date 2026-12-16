'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useGitPanel } from '@/hooks/useGitPanel'
import { useNavigate } from '@/hooks/useNavigate'
import { isActionRunning } from '@/lib/call-action'
import { canRefreshOnReturn } from '@/lib/refresh-on-return'
import { isServerReachable } from '@/lib/server-reachable'
import { hasUnsavedInput } from '@/lib/unsaved-input'

type Busy = { isBusy: boolean; isNavigating: boolean }

const isAllowed = (
  lastRefresh: number | null,
  { isBusy, isNavigating }: Busy,
): boolean =>
  canRefreshOnReturn({
    now: Date.now(),
    lastRefresh,
    isActionRunning: isBusy || isActionRunning(),
    hasUnsavedInput: hasUnsavedInput(),
    isNavigating,
  })

// Shows what changed in the vault while the user was in another program
export const useRefreshOnReturn = (): void => {
  const router = useRouter()
  const { pending } = useNavigate()
  const { isCommitting, isSyncing } = useGitPanel()
  const lastRefreshRef = useRef<number | null>(null)
  const isBusy = isCommitting || isSyncing
  const isNavigating = pending !== null

  useEffect(() => {
    const busy = { isBusy, isNavigating }

    const refresh = async () => {
      if (document.visibilityState !== 'visible') return
      if (!isAllowed(lastRefreshRef.current, busy)) return

      // Set before asking, so the second of a pair finds it
      lastRefreshRef.current = Date.now()
      // A refresh with the server gone opens the browser's error page
      if (!(await isServerReachable())) return
      if (!isAllowed(null, busy)) return

      router.refresh()
    }

    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [router, isBusy, isNavigating])
}
