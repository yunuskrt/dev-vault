import { describe, expect, it, vi } from 'vitest'

import { saveOnShortcut } from '@/lib/save-shortcut'

const press = (keys: {
  key?: string
  metaKey?: boolean
  ctrlKey?: boolean
}) => {
  const preventDefault = vi.fn()
  const save = vi.fn()
  const event = { key: 'Enter', metaKey: false, ctrlKey: false, ...keys }

  saveOnShortcut({ ...event, preventDefault }, save)

  return [save.mock.calls.length, preventDefault.mock.calls.length]
}

describe('saveOnShortcut', () => {
  it.each([{ metaKey: true }, { ctrlKey: true }])(
    'saves once and stops the key for %o',
    (keys) => {
      expect(press(keys)).toEqual([1, 1])
    },
  )

  it.each([{}, { key: 's', metaKey: true }, { key: 'a', ctrlKey: true }])(
    'leaves any other key alone, such as %o',
    (keys) => {
      expect(press(keys)).toEqual([0, 0])
    },
  )
})
