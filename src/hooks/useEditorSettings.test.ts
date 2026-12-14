import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'devvault.editor-settings'

// The browser's storage, reduced to what the hook uses
const stubStorage = (stored?: object) => {
  const values = new Map<string, string>()
  if (stored) values.set(KEY, JSON.stringify(stored))

  const setItem = vi.fn((key: string, value: string) => {
    values.set(key, value)
  })
  const getItem = vi.fn((key: string) => values.get(key) ?? null)
  vi.stubGlobal('window', { localStorage: { getItem, setItem } })

  return {
    setItem,
    getItem,
    read: (): unknown => JSON.parse(values.get(KEY) ?? 'null'),
  }
}

// The hook keeps its state in the module, so each test loads a new one
const load = () => import('@/hooks/useEditorSettings')

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('changeEditorSettings', () => {
  it('saves one change with the defaults around it', async () => {
    const storage = stubStorage()
    const { changeEditorSettings } = await load()
    changeEditorSettings({ fontSize: 18 })

    expect(storage.read()).toEqual({
      fontSize: 18,
      tabSize: 2,
      wrapsLines: false,
      theme: 'github',
    })
  })

  it('keeps what another tab saved in the meantime', async () => {
    const storage = stubStorage({ fontSize: 18 })
    const { changeEditorSettings } = await load()
    changeEditorSettings({ tabSize: 4 })

    storage.setItem(KEY, '{"fontSize":12,"tabSize":4,"wrapsLines":false}')
    changeEditorSettings({ wrapsLines: true })

    expect(storage.read()).toEqual({
      fontSize: 12,
      tabSize: 4,
      wrapsLines: true,
      theme: 'github',
    })
  })

  it('writes a clean value over a wrong one', async () => {
    const storage = stubStorage({ fontSize: 99, tabSize: 8, extra: 1 })
    const { changeEditorSettings } = await load()
    changeEditorSettings({ wrapsLines: true })

    expect(storage.read()).toEqual({
      fontSize: 14,
      tabSize: 8,
      wrapsLines: true,
      theme: 'github',
    })
  })

  it('keeps the choices while the browser refuses to save', async () => {
    const storage = stubStorage()
    const { changeEditorSettings } = await load()

    storage.setItem.mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    changeEditorSettings({ fontSize: 18 })
    expect(storage.read()).toBeNull()

    changeEditorSettings({ tabSize: 4 })
    expect(storage.read()).toEqual({
      fontSize: 18,
      tabSize: 4,
      wrapsLines: false,
      theme: 'github',
    })
  })

  it('does not fail when the storage itself is blocked', async () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
    const { changeEditorSettings } = await load()

    expect(() => changeEditorSettings({ fontSize: 18 })).not.toThrow()
  })
})

describe('useEditorSettings', () => {
  it('follows another tab that clears the storage after a refused save', async () => {
    const storage = stubStorage()
    let onStorage = (_event: { key: string | null }): void => undefined
    Object.assign(window, {
      addEventListener: (_: string, listener: typeof onStorage) => {
        onStorage = listener
      },
    })
    // Subscribes and reads once, without a component
    vi.doMock('react', () => ({
      useSyncExternalStore: (
        subscribe: (listener: () => void) => void,
        read: () => unknown,
      ) => {
        subscribe(() => undefined)
        return read()
      },
    }))
    const { changeEditorSettings, useEditorSettings } = await load()

    storage.setItem.mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    changeEditorSettings({ fontSize: 18 })
    expect(useEditorSettings()).toMatchObject({
      isStored: false,
      settings: { fontSize: 18 },
    })

    onStorage({ key: 'something-else' })
    expect(useEditorSettings().isStored).toBe(false)

    onStorage({ key: null })
    expect(useEditorSettings()).toMatchObject({
      isStored: true,
      settings: { fontSize: 14 },
    })
    vi.doUnmock('react')
  })
})

describe('resetEditorSettings', () => {
  it('puts every setting back', async () => {
    const storage = stubStorage({ fontSize: 20, tabSize: 8, wrapsLines: true })
    const { resetEditorSettings } = await load()
    resetEditorSettings()

    expect(storage.read()).toEqual({
      fontSize: 14,
      tabSize: 2,
      wrapsLines: false,
      theme: 'github',
    })
  })
})
