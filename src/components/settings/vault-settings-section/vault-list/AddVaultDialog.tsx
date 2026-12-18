'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import SetupChoices from '@/components/vault/vault-setup/SetupChoices'
import { focusMain } from '@/lib/focus-main'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus: () => void
}

// The setup screen's forms: the new vault opens, the old one stays listed
const AddVaultDialog = ({ open, onOpenChange, returnFocus }: Props) => {
  const router = useRouter()
  const [isWorking, setIsWorking] = useState(false)
  const [isSetUp, setIsSetUp] = useState(false)

  const setUp = () => {
    setIsSetUp(true)
    onOpenChange(false)
    toast.success('Opened the new vault')
    router.push('/')
    // Its own action may not have refreshed the layout, as a remote failed
    router.refresh()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isWorking) onOpenChange(false)
      }}
    >
      <DialogContent
        showCloseButton={!isWorking}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a trigger, and this has none
          event.preventDefault()
          // The page changes, so Tab goes on from the dashboard
          if (isSetUp) focusMain()
          else returnFocus()
          setIsSetUp(false)
        }}
      >
        <DialogHeader className="shrink-0 border-b border-border p-4 pr-12">
          <DialogTitle>Add a vault</DialogTitle>
          <DialogDescription>
            It opens once it is set up. The vault open now stays in your list.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <SetupChoices
            heading="Where it comes from"
            onSetUp={setUp}
            onWorkingChange={setIsWorking}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default AddVaultDialog
