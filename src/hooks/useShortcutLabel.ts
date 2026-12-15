'use client'

import { useSyncExternalStore } from 'react'
import { isMacPlatform, shortcutLabel } from '@/lib/command-palette/shortcut'

// The system never changes while the page is open
const subscribe = () => () => {}

// Null in the server's HTML, because only the browser knows the system
export const useShortcutLabel = (): string | null =>
  useSyncExternalStore(
    subscribe,
    () => shortcutLabel(isMacPlatform(navigator.platform)),
    () => null,
  )
