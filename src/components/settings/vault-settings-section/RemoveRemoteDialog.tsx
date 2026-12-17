'use client'

import React, { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { removeVaultRemote } from '@/actions/setup'
import AlertText from '@/components/dashboard/AlertText'
import NotPulledNote from '@/components/settings/vault-settings-section/NotPulledNote'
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
import { callAction } from '@/lib/call-action'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus: (isRemoved: boolean) => void
  behind: number
  next: string | null
}

const RemoveRemoteDialog = ({
  open,
  onOpenChange,
  returnFocus,
  behind,
  next,
}: Props) => {
  const [error, setError] = useState<string | null>(null)
  const [isRemoved, setIsRemoved] = useState(false)
  const [isRemoving, startRemoving] = useTransition()

  const close = () => {
    setError(null)
    onOpenChange(false)
  }

  const remove = () => {
    setError(null)
    startRemoving(async () => {
      const result = await callAction(() => removeVaultRemote())
      if (!result.success) {
        setError(result.error)
        return
      }
      toast.success(
        next
          ? 'Remote removed. Sync now uses your other remote.'
          : 'Remote removed. Your vault is on this computer only.',
      )
      setIsRemoved(true)
      close()
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isRemoving) close()
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a trigger, and this has none
          event.preventDefault()
          returnFocus(isRemoved)
          setIsRemoved(false)
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Remove the remote?</AlertDialogTitle>
          <AlertDialogDescription>
            Your items and their history stay on this computer, and the
            repository on your Git host isn&apos;t deleted.{' '}
            {next ? (
              <>
                This vault has another remote, and Sync then uses that one:{' '}
                <code className="font-mono wrap-anywhere">{next}</code>
              </>
            ) : (
              'Sync is off until you add a remote again.'
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {behind > 0 && <NotPulledNote behind={behind} />}
        {error && <AlertText>{error}</AlertText>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={isRemoving} onClick={remove}>
            {isRemoving && <Loader2 className="animate-spin" />}
            {isRemoving ? 'Removing…' : 'Remove'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default RemoveRemoteDialog
