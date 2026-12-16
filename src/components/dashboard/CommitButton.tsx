'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { useGitPanel } from '@/hooks/useGitPanel'
import { GIT_PANEL_ICONS } from '@/lib/nav-icons'
import { cn } from '@/lib/utils'
import type { GitPanelIcon } from '@/types/dashboard'

type Props = {
  label: string
  // For the accessible name
  description: string
  icon: GitPanelIcon
  toneClass: string
  collapsed?: boolean
}

const CommitButton = ({
  label,
  description,
  icon,
  toneClass,
  collapsed = false,
}: Props) => {
  const { isCommitting, commit } = useGitPanel()
  const Icon = isCommitting ? Loader2 : GIT_PANEL_ICONS[icon]

  return (
    <button
      type="button"
      onClick={commit}
      disabled={isCommitting}
      // The count alone doesn't say that this is a button to commit
      aria-label={`Commit changes. ${description}`}
      className={cn(
        '-mx-1 flex shrink-0 items-center gap-1 rounded-md px-1 py-0.5 transition-colors pointer-coarse:min-h-11 pointer-coarse:py-0',
        'hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        'disabled:cursor-progress disabled:opacity-70',
        toneClass,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          collapsed ? 'size-4' : 'size-3.5',
          isCommitting && 'animate-spin',
        )}
      />
      {!collapsed && (isCommitting ? 'Committing…' : label)}
      {collapsed && (
        <span className="sr-only">Commit changes. {description}</span>
      )}
    </button>
  )
}

export default CommitButton
