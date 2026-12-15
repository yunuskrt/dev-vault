'use client'

import React, { useRef } from 'react'
import PalettePanel from '@/components/dashboard/command-palette/PalettePanel'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import type { PaletteActionId } from '@/lib/command-palette/entries'
import type { SidebarNav } from '@/types/dashboard'

type Props = {
  types: SidebarNav['types']
  open: boolean
  onAction: (id: PaletteActionId) => void
  onClose: () => void
  returnFocus: () => void
}

const CommandPalette = ({
  types,
  open,
  onAction,
  onClose,
  returnFocus,
}: Props) => {
  // Runs once the palette is gone, so what it opens can take the focus
  const chosen = useRef<(() => void) | null>(null)

  const run = (action: () => void) => {
    chosen.current = action
    onClose()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        // Not centred, or it would move as the list grows. Closes at once
        className="top-4 translate-y-0 gap-0 overflow-hidden p-0 sm:top-[12dvh] sm:max-w-xl data-closed:animate-none"
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a `DialogTrigger`
          event.preventDefault()
          // Not while the palette is open again already
          if (document.activeElement === document.body) returnFocus()
          chosen.current?.()
        }}
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <PalettePanel types={types} onAction={onAction} onRun={run} />
      </DialogContent>
    </Dialog>
  )
}

export default CommandPalette
