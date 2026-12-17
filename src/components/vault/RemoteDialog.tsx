'use client'

import React, { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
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
import type { ActionResult } from '@/types/actions'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // The button that opened it may be gone once it is done
  returnFocus: (isDone: boolean) => void
  title: string
  description: string
  // More to know before the address is sent
  note?: React.ReactNode
  submitLabel: string
  doneMessage: string
  send: (address: string) => Promise<ActionResult<null>>
}

const HINT =
  'An empty repository on your Git host, or one that already holds this vault.'

const RemoteDialog = ({
  open,
  onOpenChange,
  returnFocus,
  title,
  description,
  note,
  submitLabel,
  doneMessage,
  send,
}: Props) => {
  const idPrefix = useId()
  const id = `${idPrefix}-address`
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [isDone, setIsDone] = useState(false)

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

  const submit = async () => {
    if (isWorking) return
    if (!address.trim()) {
      showFieldError('Name a Git address.')
      return
    }

    setIsWorking(true)
    setError(null)
    setFormError(null)
    const result = await callAction(() => send(address))
    setIsWorking(false)

    if (result.success) {
      toast.success(doneMessage)
      setIsDone(true)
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
          returnFocus(isDone)
          setIsDone(false)
        }}
      >
        <DialogHeader className="shrink-0 border-b border-border p-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          {note}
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
          {/* Enter in the field sends it, as in any one-line form */}
          <button type="submit" hidden />
        </form>

        {formError && <AlertText isBar>{formError}</AlertText>}

        <DialogFooter className="m-0 shrink-0">
          <Button variant="outline" aria-disabled={isWorking} onClick={close}>
            Cancel
          </Button>
          {/* Not disabled while working, as that would lose the focus */}
          <Button aria-disabled={isWorking} onClick={submit}>
            {isWorking && <Loader2 className="animate-spin" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default RemoteDialog
