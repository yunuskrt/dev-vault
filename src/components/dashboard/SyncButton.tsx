'use client'

import React, { useTransition } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { syncVault } from '@/actions/vault'
import { pluralize } from '@/lib/format'
import { GIT_PANEL_ICONS } from '@/lib/nav-icons'
import { cn } from '@/lib/utils'
import type { SyncOutcome } from '@/lib/git/types'
import type { GitPanelIcon } from '@/types/dashboard'

type Props = {
  // For the accessible name
  description: string
  // Collapsed, this button is the only sign of the vault's state
  icon: GitPanelIcon
  toneClass?: string
  collapsed?: boolean
}

// Reports only what the server confirmed, never a success in advance
const SyncButton = ({
  description,
  icon,
  toneClass,
  collapsed = false,
}: Props) => {
  const [isPending, startTransition] = useTransition()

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

  const handleSync = () => {
    startTransition(async () => {
      const result = await syncVault({})

      if (result.success) {
        announce(result.data)
      } else {
        toast.error(result.error)
      }
    })
  }

  const label = isPending ? 'Syncing…' : 'Sync'
  const Idle = collapsed ? GIT_PANEL_ICONS[icon] : RefreshCw
  const Icon = isPending ? Loader2 : Idle

  return (
    <button
      type="button"
      onClick={handleSync}
      disabled={isPending}
      // "Sync" alone doesn't say what it would do
      aria-label={`Sync with the remote. ${description}`}
      className={cn(
        '-mx-1 flex shrink-0 items-center gap-1 rounded-md px-1 py-0.5 transition-colors',
        'hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        'disabled:cursor-progress disabled:opacity-70',
        collapsed && toneClass,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          collapsed ? 'size-4' : 'size-3',
          isPending && 'animate-spin',
        )}
      />
      {collapsed ? (
        <span className="sr-only">
          {label}. {description}
        </span>
      ) : (
        label
      )}
    </button>
  )
}

export default SyncButton
