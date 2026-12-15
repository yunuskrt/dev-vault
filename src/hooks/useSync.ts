'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { syncVault } from '@/actions/vault'
import { pluralize } from '@/lib/format'
import type { SyncOutcome } from '@/lib/git/types'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

type Sync = {
  // Stays true until the new state is on screen
  isSyncing: boolean
  sync: () => void
}

// No toast for a conflict: the sidebar shows it until it is resolved
const announce = (outcome: SyncOutcome): void => {
  switch (outcome.kind) {
    case 'up-to-date':
      toast('Already up to date')
      return
    case 'pulled':
      toast.success(`Pulled ${pluralize(outcome.commits, 'change')}`)
      return
    case 'pushed':
      toast.success(`Pushed ${pluralize(outcome.commits, 'commit')}`)
      return
    case 'synced':
      toast.success(
        `Pulled ${pluralize(outcome.pulled, 'change')} and pushed ${pluralize(outcome.pushed, 'commit')}`,
      )
      return
    case 'no-remote':
      toast.warning('No remote configured', {
        description:
          'Add one with `git remote add origin <url>` in your vault.',
      })
      return
    case 'conflict':
      return
  }
}

// Reports only what the server confirmed, never a success in advance
export const useSync = (): Sync => {
  const [isSyncing, startTransition] = useTransition()

  const sync = () => {
    startTransition(async () => {
      try {
        const result = await syncVault({})

        if (result.success) {
          announce(result.data)
        } else {
          toast.error(result.error)
        }
      } catch {
        toast.error(UNREACHABLE_MESSAGE)
      }
    })
  }

  return { isSyncing, sync }
}
