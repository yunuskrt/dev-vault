'use client'

import React, { useRef, useState, useTransition } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { checkItemGitState, deleteItem } from '@/actions/vault'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { isItemOpen } from '@/hooks/useItemParam'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemGitState } from '@/types/items'

type Props = {
  item: DashboardItem
  // Only the icon, also on a wide screen
  isCompact: boolean
  // Before the request, as the page can lose the item before it answers
  onDelete: () => void
  onDeleted: () => void
}

const CONSEQUENCES: Record<ItemGitState, string> = {
  saved: "You can still find it in your vault's Git history.",
  changed:
    "Its latest changes aren't committed and will be lost. The last committed version stays in Git.",
  new: "It was never committed, so you can't get it back.",
  unknown: "DevVault can't tell if it's in Git, so you may not get it back.",
}

const DeleteButton = ({ item, isCompact, onDelete, onDeleted }: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  // Null while the answer is on its way
  const [gitState, setGitState] = useState<ItemGitState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, startTransition] = useTransition()
  const lastCheck = useRef(0)
  const dialog = useRef<HTMLDivElement>(null)

  const assetName =
    (item.type === 'image' || item.type === 'file') && item.assetUrl !== null
      ? item.fileName
      : null

  const checkGit = async () => {
    const check = ++lastCheck.current
    setGitState(null)

    const state = await checkItemGitState({ id: item.id })
      .then((result) => (result.success ? result.data.state : 'unknown'))
      .catch(() => 'unknown' as const)

    // Closed and opened again: only the newest answer counts
    if (check === lastCheck.current) setGitState(state)
  }

  const handleOpenChange = (open: boolean) => {
    if (isDeleting) return

    setIsOpen(open)
    if (open) {
      setError(null)
      void checkGit()
    }
  }

  // Back closes the drawer during a delete, and the dialog with it
  const showError = (message: string) => {
    if (dialog.current && isItemOpen(item.id)) setError(message)
    else toast.error(`Could not delete "${item.title}". ${message}`)
  }

  const handleDelete = () => {
    onDelete()
    setError(null)

    startTransition(async () => {
      try {
        const result = await deleteItem({ id: item.id })

        if (result.success) {
          toast.success(`Deleted "${item.title}"`)
          setIsOpen(false)
          onDeleted()
        } else {
          showError(result.error)
        }
      } catch {
        showError(UNREACHABLE_MESSAGE)
      }
    })
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm" className="ml-auto">
          <Trash2 />
          <span className={cn('sr-only', !isCompact && 'sm:not-sr-only')}>
            Delete
          </span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent ref={dialog}>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            Delete &quot;{item.title}&quot;?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div
              aria-live="polite"
              className="min-h-10 space-y-2 wrap-anywhere"
            >
              {gitState ? (
                <p>{CONSEQUENCES[gitState]}</p>
              ) : (
                // Only for a slow answer, or it would flash every time
                <p className="animate-in delay-500 fill-mode-backwards fade-in">
                  Checking Git…
                </p>
              )}
              {gitState && assetName && (
                <p>
                  This deletes <code>{assetName}</code> too.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm wrap-anywhere text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={gitState === null || isDeleting}
            onClick={handleDelete}
          >
            {isDeleting && <Loader2 className="animate-spin" />}
            {isDeleting ? 'Deleting…' : 'Delete'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteButton
