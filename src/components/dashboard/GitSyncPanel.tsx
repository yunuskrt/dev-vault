'use client'

import React, { useEffect, useRef, useState } from 'react'
import { GitBranch, Plus } from 'lucide-react'
import CommitButton from '@/components/dashboard/CommitButton'
import SyncButton from '@/components/dashboard/SyncButton'
import AddRemoteDialog from '@/components/vault/AddRemoteDialog'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useGitPanel } from '@/hooks/useGitPanel'
import { GIT_PANEL_ICONS } from '@/lib/nav-icons'
import { cn } from '@/lib/utils'
import type { GitPanelState, GitPanelTone } from '@/types/dashboard'

type Props = {
  // From the server. Nothing here may read Git
  git: GitPanelState
  collapsed: boolean
  onOpenConflicts: () => void
}

const TONE_CLASS: Record<GitPanelTone, string> = {
  ok: 'text-primary-text',
  info: 'text-muted-foreground',
  warn: 'text-warning-text',
  danger: 'text-destructive',
}

const GitSyncPanel = ({ git, collapsed, onOpenConflicts }: Props) => {
  const StateIcon = GIT_PANEL_ICONS[git.icon]

  const { canCommit } = useGitPanel()

  const canResolve = git.icon === 'conflict' || git.icon === 'paused'
  const canAddRemote = git.icon === 'local-only'

  const [isAddingRemote, setIsAddingRemote] = useState(false)
  // Sync replaces Add remote once it is added, so the focus goes there
  const isFocusingSync = useRef(false)
  const addRemoteRef = useRef<HTMLButtonElement>(null)
  const syncRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isFocusingSync.current || !git.canSync) return
    syncRef.current?.focus()
    isFocusingSync.current = false
  }, [git.canSync])

  if (collapsed) {
    // The collapsed sidebar has room for one control, so the urgent one wins
    const collapsedTooltip = canResolve
      ? `Resolve conflicts. ${git.description}`
      : canCommit
        ? `Commit changes. ${git.description}`
        : git.canSync
          ? `Sync with the remote. ${git.description}`
          : git.description

    return (
      <div className="flex shrink-0 justify-center border-t border-sidebar-border/60 p-3">
        <Tooltip>
          <TooltipTrigger asChild>
            {canResolve ? (
              // First, because a conflict blocks both Commit and Sync
              <button
                type="button"
                onClick={onOpenConflicts}
                className={cn(
                  '-mx-1 flex shrink-0 items-center rounded-md px-1 py-0.5 transition-colors',
                  'hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  TONE_CLASS[git.tone],
                )}
              >
                <StateIcon aria-hidden="true" className="size-4" />
                <span className="sr-only">
                  Resolve conflicts. {git.description}
                </span>
              </button>
            ) : canCommit ? (
              <CommitButton
                collapsed
                label={git.summary}
                description={git.description}
                icon={git.icon}
                toneClass={TONE_CLASS[git.tone]}
              />
            ) : git.canSync ? (
              <SyncButton
                collapsed
                description={git.description}
                icon={git.icon}
                toneClass={TONE_CLASS[git.tone]}
              />
            ) : (
              <span className="flex items-center">
                <StateIcon
                  aria-hidden="true"
                  className={cn('size-4', TONE_CLASS[git.tone])}
                />
                <span className="sr-only">{git.description}</span>
              </span>
            )}
          </TooltipTrigger>
          <TooltipContent side="right">{collapsedTooltip}</TooltipContent>
        </Tooltip>
      </div>
    )
  }

  return (
    <div className="shrink-0 border-t border-sidebar-border/60 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          <GitBranch aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{git.branch ?? 'No branch'}</span>
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            {canResolve ? (
              <button
                type="button"
                onClick={onOpenConflicts}
                className={cn(
                  '-mx-1 flex shrink-0 items-center gap-1 rounded-md px-1 py-0.5 transition-colors',
                  'hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  TONE_CLASS[git.tone],
                )}
              >
                <StateIcon aria-hidden="true" className="size-3.5" />
                {git.summary}
                <span className="sr-only">. Resolve. {git.description}</span>
              </button>
            ) : canCommit ? (
              <CommitButton
                label={git.summary}
                description={git.description}
                icon={git.icon}
                toneClass={TONE_CLASS[git.tone]}
              />
            ) : (
              // The full sentence doesn't fit, so it is in the tooltip
              <span
                className={cn(
                  'flex shrink-0 items-center gap-1',
                  TONE_CLASS[git.tone],
                )}
              >
                <StateIcon aria-hidden="true" className="size-3.5" />
                {git.summary}
                <span className="sr-only">. {git.description}</span>
              </span>
            )}
          </TooltipTrigger>
          <TooltipContent side="top">
            {canResolve
              ? `Resolve these conflicts. ${git.description}`
              : canCommit
                ? `Commit these changes. ${git.description}`
                : git.description}
          </TooltipContent>
        </Tooltip>
      </div>

      {(git.detail || git.canSync || canAddRemote) && (
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{git.detail}</span>
          {git.canSync && (
            <SyncButton
              ref={syncRef}
              description={git.description}
              icon={git.icon}
            />
          )}
          {canAddRemote && (
            <button
              ref={addRemoteRef}
              type="button"
              onClick={() => setIsAddingRemote(true)}
              className={cn(
                '-mx-1 flex shrink-0 items-center gap-1 rounded-md px-1 py-0.5 transition-colors pointer-coarse:min-h-11 pointer-coarse:py-0',
                'hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              )}
            >
              <Plus aria-hidden="true" className="size-3" />
              Add remote
            </button>
          )}
        </div>
      )}

      {/* Outside the row, which changes once the remote is added */}
      <AddRemoteDialog
        open={isAddingRemote}
        onOpenChange={setIsAddingRemote}
        returnFocus={(isAdded) => {
          if (!isAdded) addRemoteRef.current?.focus()
          else if (syncRef.current) syncRef.current.focus()
          else isFocusingSync.current = true
        }}
      />
    </div>
  )
}

export default GitSyncPanel
