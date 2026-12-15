import { describe, expect, it } from 'vitest'

import {
  isMacPlatform,
  readShortcut,
  shortcutLabel,
} from '@/lib/command-palette/shortcut'

const press = (keys: Partial<Parameters<typeof readShortcut>[0]>) => ({
  key: 'k',
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  ...keys,
})

describe('readShortcut', () => {
  it('is Cmd+K on a Mac and Ctrl+K elsewhere', () => {
    expect(readShortcut(press({ metaKey: true }), true)).toBe('press')
    expect(readShortcut(press({ ctrlKey: true }), false)).toBe('press')
  })

  it('leaves the other key of each system alone', () => {
    expect(readShortcut(press({ ctrlKey: true }), true)).toBeNull()
    expect(readShortcut(press({ metaKey: true }), false)).toBeNull()
  })

  it('works with Caps Lock on', () => {
    expect(readShortcut(press({ key: 'K', metaKey: true }), true)).toBe('press')
  })

  it.each(['shiftKey', 'altKey'] as const)('refuses it with %s', (key) => {
    expect(readShortcut(press({ metaKey: true, [key]: true }), true)).toBeNull()
    expect(
      readShortcut(press({ ctrlKey: true, [key]: true }), false),
    ).toBeNull()
  })

  it('refuses both modifiers at once, a bare K and another key', () => {
    const both = press({ metaKey: true, ctrlKey: true })

    expect(readShortcut(both, true)).toBeNull()
    expect(readShortcut(both, false)).toBeNull()
    expect(readShortcut(press({}), true)).toBeNull()
    expect(readShortcut(press({ key: 'j', metaKey: true }), true)).toBeNull()
  })

  // Otherwise the palette would open and close while the key is down
  it('tells a held key from a press', () => {
    expect(readShortcut(press({ metaKey: true, repeat: true }), true)).toBe(
      'held',
    )
  })
})

describe('the name of the shortcut', () => {
  it.each([
    ['MacIntel', '⌘K'],
    ['iPad', '⌘K'],
    ['Win32', 'Ctrl K'],
    ['Linux x86_64', 'Ctrl K'],
    ['', 'Ctrl K'],
  ])('on %s is %s', (platform, label) => {
    expect(shortcutLabel(isMacPlatform(platform))).toBe(label)
  })
})
