'use client'

import React, { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { forgetVaultFromList } from '@/actions/setup'
import AlertText from '@/components/dashboard/AlertText'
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
import type { ShownVault } from '@/types/setup'

type Props = {
  // Null while closed. Kept while it closes, so its text stays
  vault: ShownVault | null
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus: (isForgotten: boolean) => void
}

const ForgetVaultDialog = ({
  vault,
  open,
  onOpenChange,
  returnFocus,
}: Props) => {
  const [error, setError] = useState<string | null>(null)
  const [isForgotten, setIsForgotten] = useState(false)
  const [isForgetting, startForgetting] = useTransition()

  const close = () => {
    setError(null)
    onOpenChange(false)
  }

  const forget = () => {
    if (!vault) return
    setError(null)
    startForgetting(async () => {
      const result = await callAction(() =>
        forgetVaultFromList({ path: vault.path }),
      )
      if (!result.success) {
        setError(result.error)
        return
      }
      toast.success(`Forgot ${vault.name}. Its folder is still there.`)
      setIsForgotten(true)
      close()
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isForgetting) close()
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a trigger, and this has none
          event.preventDefault()
          returnFocus(isForgotten)
          setIsForgotten(false)
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Forget {vault?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            DevVault takes it off this list. Its folder, its items and their
            history stay where they are:{' '}
            <code className="font-mono wrap-anywhere">{vault?.path}</code>. Use
            it again any time with Add a vault.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <AlertText>{error}</AlertText>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isForgetting}>Cancel</AlertDialogCancel>
          <Button disabled={isForgetting} onClick={forget}>
            {isForgetting && (
              <Loader2 aria-hidden="true" className="animate-spin" />
            )}
            {isForgetting ? 'Forgetting…' : 'Forget'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default ForgetVaultDialog
