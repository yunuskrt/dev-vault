// No vault imports: the palette and the search box in the browser use this

type KeyPress = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'repeat'
>

// `held` runs nothing, but the browser must not get the key either
export const readShortcut = (
  event: KeyPress,
  isMac: boolean,
): 'press' | 'held' | null => {
  // On a Mac, Ctrl+K deletes to the end of the line
  const hasModifier = isMac
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey

  if (!hasModifier || event.altKey || event.shiftKey) return null
  // `K` with Caps Lock on
  if (event.key.toLowerCase() !== 'k') return null

  return event.repeat ? 'held' : 'press'
}

export const shortcutLabel = (isMac: boolean): string =>
  isMac ? '⌘K' : 'Ctrl K'

// An iPad with a keyboard has Cmd too
export const isMacPlatform = (platform: string): boolean =>
  /^(mac|iphone|ipad)/i.test(platform)
