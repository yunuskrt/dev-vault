'use client'

import React, { startTransition, useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { deleteCollection } from '@/actions/vault'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { isCollectionPage } from '@/lib/collection-href'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import type { CollectionTarget } from '@/types/collection-form'

type Props = {
  collection: CollectionTarget
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

const keptItems = (count: number): string => {
  if (count === 0) return 'It has no items.'
  const items = count === 1 ? 'Its item stays' : `Its ${count} items stay`
  return `${items} in your vault. Only the collection is deleted.`
}

const DeleteCollectionDialog = ({
  collection,
  open,
  onClose,
  returnFocus,
}: Props) => {
  const router = useRouter()
  const pathname = usePathname()
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, startDeleting] = useTransition()
  const isOnItsPage = isCollectionPage(pathname, collection.id)

  const finish = () => {
    toast.success(`Deleted "${collection.name}"`)
    if (!isOnItsPage) {
      onClose()
      return
    }

    // Its page is gone, so the list of collections takes its place
    startTransition(() => {
      router.push('/collections')
      onClose()
    })
  }

  const handleDelete = () => {
    setError(null)
    startDeleting(async () => {
      try {
        const result = await deleteCollection({ id: collection.id })
        if (result.success) finish()
        else setError(result.error)
      } catch {
        setError(UNREACHABLE_MESSAGE)
      }
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isDeleting) onClose()
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a trigger, and this has none
          event.preventDefault()
          returnFocus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            Delete &quot;{collection.name}&quot;?
          </AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {keptItems(collection.count)}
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
            disabled={isDeleting}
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

export default DeleteCollectionDialog
