'use client'

import React from 'react'
import { useCommandPalette } from '@/hooks/useCommandPalette'
import { useShortcutLabel } from '@/hooks/useShortcutLabel'

type Props = {}

const ShortcutButton = ({}: Props) => {
  const { openPalette } = useCommandPalette()
  const label = useShortcutLabel()

  if (!label) return null

  return (
    <button
      type="button"
      onClick={openPalette}
      aria-label={`Open the command palette, ${label}`}
      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:hidden"
    >
      {label}
    </button>
  )
}

export default ShortcutButton
