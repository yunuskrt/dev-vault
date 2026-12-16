'use client'

import React from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { useGitPanel } from '@/hooks/useGitPanel'
import { GIT_PANEL_ICONS } from '@/lib/nav-icons'
import { cn } from '@/lib/utils'
import type { GitPanelIcon } from '@/types/dashboard'

type Props = {
  // For the accessible name
  description: string
  // Collapsed, this button is the only sign of the vault's state
  icon: GitPanelIcon
  toneClass?: string
  collapsed?: boolean
  ref?: React.Ref<HTMLButtonElement>
}

const SyncButton = ({
  description,
  icon,
  toneClass,
  collapsed = false,
  ref,
}: Props) => {
  const { isSyncing, sync } = useGitPanel()
  const label = isSyncing ? 'Syncing…' : 'Sync'
  const Idle = collapsed ? GIT_PANEL_ICONS[icon] : RefreshCw
  const Icon = isSyncing ? Loader2 : Idle

  return (
    <button
      ref={ref}
      type="button"
      onClick={sync}
      disabled={isSyncing}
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
          isSyncing && 'animate-spin',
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
