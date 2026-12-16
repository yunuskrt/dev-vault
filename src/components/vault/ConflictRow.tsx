'use client'

import React, { useTransition } from 'react'
import { ExternalLink, FileWarning, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { openInEditor, resolveConflict } from '@/actions/vault'
import TypeIcon from '@/components/dashboard/TypeIcon'
import { Button } from '@/components/ui/button'
import { callAction } from '@/lib/call-action'
import type { ConflictSide } from '@/lib/git/types'
import type { ConflictEntry } from '@/types/dashboard'

type Props = {
  conflict: ConflictEntry
}

// Says mine or theirs, never --ours: git-vault-notes.md § Conflict sides
const ConflictRow = ({ conflict }: Props) => {
  const [isPending, startTransition] = useTransition()

  const keep = (side: ConflictSide) => {
    startTransition(async () => {
      const result = await callAction(() =>
        resolveConflict({ path: conflict.path, side }),
      )

      if (result.success) {
        toast.success(
          side === 'mine'
            ? 'Kept this computer’s version'
            : 'Kept the other computer’s version',
          { description: conflict.title ?? conflict.path },
        )
      } else {
        toast.error(result.error)
      }
    })
  }

  const open = () => {
    startTransition(async () => {
      const result = await callAction(() =>
        openInEditor({ path: conflict.path }),
      )
      if (!result.success) toast.error(result.error)
    })
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
      <span className="flex min-w-0 flex-1 items-start gap-2.5">
        {conflict.type ? (
          <TypeIcon type={conflict.type} chip />
        ) : (
          // A file outside the type folders still has to be resolvable
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileWarning aria-hidden="true" className="size-4" />
          </span>
        )}
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-medium">
            {conflict.title ?? conflict.path}
          </span>
          {conflict.title && (
            <span className="truncate font-mono text-xs text-muted-foreground">
              {conflict.path}
            </span>
          )}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        {/* The accessible name spells out what "mine" and "theirs" mean */}
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => keep('mine')}
          aria-label={`Keep this computer’s version of ${conflict.title ?? conflict.path}`}
          title="Keep this computer’s version"
        >
          {isPending && <Loader2 className="animate-spin" />}
          Keep mine
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => keep('theirs')}
          aria-label={`Keep the incoming version of ${conflict.title ?? conflict.path}`}
          title="Keep the version that came from the remote"
        >
          Keep theirs
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={isPending}
          onClick={open}
          // Every row has this button, so the name includes the file
          aria-label={`Open ${conflict.path} in your editor`}
        >
          <ExternalLink />
        </Button>
      </span>
    </li>
  )
}

export default ConflictRow
