'use client'

import { createContext, useContext } from 'react'

type CommandPalette = {
  openPalette: () => void
}

export const CommandPaletteContext = createContext<CommandPalette | null>(null)

export const useCommandPalette = (): CommandPalette => {
  const palette = useContext(CommandPaletteContext)
  if (!palette) {
    throw new Error('useCommandPalette needs a CommandPaletteContext')
  }

  return palette
}
