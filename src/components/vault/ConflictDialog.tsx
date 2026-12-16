'use client'

import React, { useTransition } from 'react'
import { Loader2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { abortMerge, completeMerge } from '@/actions/vault'
import ConflictRow from '@/components/vault/ConflictRow'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { callAction } from '@/lib/call-action'
import { pluralize } from '@/lib/format'
import type { VaultAlerts } from '@/types/dashboard'

type Props = {
  alerts: VaultAlerts
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Shows the server's list after each action, and keeps no copy of its own
const ConflictDialog = ({ alerts, open, onOpenChange }: Props) => {
  const [isPending, startTransition] = useTransition()
  const { conflicts, operation } = alerts

  const remaining = conflicts.length

  const complete = () => {
    startTransition(async () => {
      const result = await callAction(() => completeMerge({}))

      if (!result.success) {
        toast.error(result.error)
        return
      }

      // The list alone looks as if the first choice was lost
      if (result.data.kind === 'conflict') {
        toast.warning('More files are in conflict')
        return
      }

      toast.success(
        result.data.kind === 'continued'
          ? 'Merge completed'
          : // After a failed autostash restore there is no merge to complete
            'Conflicts resolved — your changes are staged and ready to commit',
      )
      onOpenChange(false)
    })
  }

  const abort = () => {
    startTransition(async () => {
      const result = await callAction(() => abortMerge({}))

      if (!result.success) {
        toast.error(result.error)
        return
      }

      toast.success(
        result.data.operation
          ? `${result.data.operation === 'rebase' ? 'Rebase' : 'Merge'} aborted — your vault is back where it started`
          : 'There was nothing in progress to abort',
      )
      onOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Must replace the base width: code-notes.md § UI libraries */}
      <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] flex-col gap-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert
              aria-hidden="true"
              className="size-4 text-destructive"
            />
            Resolve conflicts
          </DialogTitle>
          <DialogDescription>
            {remaining > 0
              ? `The same ${pluralize(remaining, 'file')} changed on this computer and on the remote. Choose which version to keep — nothing is saved to your vault until you do.`
              : 'Everything is resolved. Finish the merge to apply it.'}
          </DialogDescription>
        </DialogHeader>

        {remaining > 0 ? (
          <ul className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
            {conflicts.map((conflict) => (
              <ConflictRow key={conflict.path} conflict={conflict} />
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No files are in conflict.
          </p>
        )}

        <DialogFooter className="sm:justify-between">
          {/* With nothing in progress, an abort would delete the user's own edits */}
          {operation ? (
            <Button
              variant="destructive"
              onClick={abort}
              disabled={isPending}
              title="Undo the whole sync and put your vault back where it started"
            >
              Abort
            </Button>
          ) : (
            <span />
          )}

          <Button
            onClick={complete}
            disabled={isPending || remaining > 0}
            title={
              remaining > 0
                ? 'Resolve every file first'
                : 'Finish the merge and apply it'
            }
          >
            {isPending && <Loader2 className="animate-spin" />}
            Complete merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConflictDialog
