'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useGitPanel } from '@/hooks/useGitPanel'
import { GIT_PANEL_ICONS } from '@/lib/nav-icons'

type Props = {}

const CommitFooter = ({}: Props) => {
  const { git, canCommit, isCommitting, commit } = useGitPanel()
  const Icon = isCommitting ? Loader2 : GIT_PANEL_ICONS[git.icon]

  if (!canCommit) return null

  return (
    <div className="shrink-0 space-y-2 border-t border-border px-4 py-3">
      <Button
        className="w-full"
        onClick={commit}
        disabled={isCommitting}
        aria-describedby="commit-footer-note"
      >
        <Icon className={isCommitting ? 'animate-spin' : undefined} />
        {isCommitting ? (
          'Committing…'
        ) : (
          <>
            Commit changes
            <span className="font-normal opacity-80">{git.summary}</span>
          </>
        )}
      </Button>
      <p
        id="commit-footer-note"
        className="text-center text-xs text-muted-foreground"
      >
        Commits every change in your vault, not only this item.
      </p>
    </div>
  )
}

export default CommitFooter
