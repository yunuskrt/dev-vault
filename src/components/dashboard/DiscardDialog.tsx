'use client'

import React, { useRef } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onDiscard: () => void
}

const DiscardDialog = ({ title, open, onOpenChange, onDiscard }: Props) => {
  const isDiscarding = useRef(false)
  const returnTo = useRef<HTMLElement | null>(null)

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          isDiscarding.current = false
          // Still the form's field: Radix moves the focus after this
          returnTo.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
        }}
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a trigger, and this has none
          event.preventDefault()
          // On Discard the form closes too, and puts the focus back itself
          if (!isDiscarding.current) returnTo.current?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            What you entered hasn&apos;t been saved and will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              isDiscarding.current = true
              onDiscard()
            }}
          >
            Discard
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DiscardDialog
