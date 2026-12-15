import type React from 'react'

type Press = Pick<
  React.KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'preventDefault'
>

// Cmd or Ctrl with Enter, on every system
export const saveOnShortcut = (event: Press, save: () => void): void => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    save()
  }
}
