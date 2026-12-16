'use client'

import React, { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addRemoteToVault } from '@/actions/setup'
import AlertText from '@/components/dashboard/AlertText'
import FormField from '@/components/dashboard/item-form/FormField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { callAction } from '@/lib/call-action'
import { fieldAria } from '@/lib/field-aria'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // The button that opened it may be gone once a remote is added
  returnFocus: (isAdded: boolean) => void
}

const HINT = 'An empty repository on your Git host, such as an SSH address.'

const AddRemoteDialog = ({ open, onOpenChange, returnFocus }: Props) => {
  const idPrefix = useId()
  const id = `${idPrefix}-address`
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [isAdded, setIsAdded] = useState(false)

  const showFieldError = (message: string) => {
    setError(message)
    document.getElementById(id)?.focus()
  }

  // Git is asking the server meanwhile, and closing wouldn't stop it
  const close = () => {
    if (isWorking) return
    setError(null)
    setFormError(null)
    onOpenChange(false)
  }

  const add = async () => {
    if (isWorking) return
    if (!address.trim()) {
      showFieldError('Name a Git address.')
      return
    }

    setIsWorking(true)
    setError(null)
    setFormError(null)
    const result = await callAction(() => addRemoteToVault({ address }))
    setIsWorking(false)

    if (result.success) {
      toast.success('Remote added. Sync to push your vault to it.')
      setIsAdded(true)
      setAddress('')
      close()
      return
    }
    if (result.code === 'ADDRESS_REFUSED') showFieldError(result.error)
    else setFormError(result.error)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <DialogContent
        showCloseButton={!isWorking}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-120"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(id)?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocus(isAdded)
          setIsAdded(false)
        }}
      >
        <DialogHeader className="shrink-0 border-b border-border p-4 pr-12">
          <DialogTitle>Add a remote</DialogTitle>
          <DialogDescription>
            Sync then pushes your vault to it, and pulls from it later.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
          onSubmit={(event) => {
            event.preventDefault()
            add()
          }}
        >
          <FormField
            id={id}
            label="Git address"
            error={error ?? undefined}
            hint={HINT}
          >
            <Input
              id={id}
              value={address}
              readOnly={isWorking}
              onChange={(event) => {
                setAddress(event.target.value)
                setError(null)
                setFormError(null)
              }}
              placeholder="git@github.com:you/devvault.git"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-9 font-mono"
              {...fieldAria(id, error ?? undefined, HINT)}
            />
          </FormField>
          <p
            role="status"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {isWorking ? 'Checking the address…' : ''}
          </p>
          {/* Enter in the field adds it, as in any one-line form */}
          <button type="submit" hidden />
        </form>

        {formError && <AlertText isBar>{formError}</AlertText>}

        <DialogFooter className="m-0 shrink-0">
          <Button variant="outline" aria-disabled={isWorking} onClick={close}>
            Cancel
          </Button>
          {/* Not disabled while working, as that would lose the focus */}
          <Button aria-disabled={isWorking} onClick={add}>
            {isWorking && <Loader2 className="animate-spin" />}
            Add the remote
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AddRemoteDialog
