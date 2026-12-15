'use client'

import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import { isMacPlatform, readShortcut } from '@/lib/command-palette/shortcut'

// Two of these at once would fight for the focus
const OPEN_LAYER = ['dialog', 'alertdialog', 'menu', 'listbox']
  .map((role) => `[role="${role}"][data-state="open"]`)
  .join(',')

type PaletteDialog = {
  // A new key each time, so the palette starts empty
  key: number
  open: boolean
}

// `openerRef` gets the element that had the focus before
export const usePaletteDialog = (openerRef: RefObject<HTMLElement | null>) => {
  const [palette, setPalette] = useState<PaletteDialog>({ key: 0, open: false })

  const openPalette = () => {
    if (document.querySelector(OPEN_LAYER)) return

    const active = document.activeElement
    // While a dialog fades out, the focus can still be in it
    if (active instanceof HTMLElement && !active.closest('[role="dialog"]')) {
      openerRef.current =
        active === document.body ? document.querySelector('main') : active
    }
    setPalette(({ key }) => ({ key: key + 1, open: true }))
  }

  const closePalette = () =>
    setPalette((current) => ({ ...current, open: false }))

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const shortcut = readShortcut(event, isMacPlatform(navigator.platform))
    if (!shortcut) return

    // Chrome and Firefox would go to their own search
    event.preventDefault()
    if (shortcut === 'held') return
    if (palette.open) closePalette()
    else openPalette()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    document.addEventListener('keydown', listener)

    return () => document.removeEventListener('keydown', listener)
  }, [])

  return { palette, openPalette, closePalette }
}
