import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ActionResult } from '@/types/actions'
import { callAction, isActionRunning } from '@/lib/call-action'
import { UNREACHABLE_MESSAGE, VAULT_SWITCHED_MESSAGE } from '@/lib/messages'
import { showVault } from '@/lib/shown-vault'

afterEach(() => {
  showVault(null)
  vi.unstubAllGlobals()
})

const stubLocation = () => {
  const assign = vi.fn()
  vi.stubGlobal('window', {
    location: { href: 'http://127.0.0.1:3000/items/note', assign },
  })
  return assign
}

describe('callAction', () => {
  it('gives the answer of the action as it is', async () => {
    const done = { success: true, data: { id: 'a' } } as const
    const refused = {
      success: false,
      error: 'Changed elsewhere.',
      code: 'ITEM_CHANGED',
    } as const

    expect(await callAction(async () => done)).toBe(done)
    expect(await callAction(async () => refused)).toBe(refused)
  })

  it('gives a failure when no answer comes', async () => {
    const result = await callAction(() =>
      Promise.reject(new TypeError('Failed to fetch')),
    )

    expect(result).toEqual({ success: false, error: UNREACHABLE_MESSAGE })
  })

  it('knows an action runs until it ends, also when it fails', async () => {
    let finish = (): void => {}
    const running = callAction(
      () =>
        new Promise<ActionResult<null>>((resolve) => {
          finish = () => resolve({ success: true, data: null })
        }),
    )
    const failing = callAction(() => Promise.reject(new Error('gone')))

    expect(isActionRunning()).toBe(true)
    await failing
    expect(isActionRunning()).toBe(true)

    finish()
    await running
    expect(isActionRunning()).toBe(false)
  })

  it('runs nothing, and loads the dashboard, once another vault is open', async () => {
    const assign = stubLocation()
    const call = vi.fn(async () => ({ success: true, data: null }) as const)
    showVault({ key: 'work', readOpenKey: async () => 'play' })

    const result = await callAction(call)

    expect(result).toEqual({ success: false, error: VAULT_SWITCHED_MESSAGE })
    expect(call).not.toHaveBeenCalled()
    expect(String(assign.mock.calls[0]?.[0])).toBe('http://127.0.0.1:3000/')
  })

  it('runs the action while the page shows the open vault', async () => {
    const assign = stubLocation()
    showVault({ key: 'work', readOpenKey: async () => 'work' })

    const result = await callAction(async () => ({ success: true, data: 1 }))

    expect(result).toEqual({ success: true, data: 1 })
    expect(assign).not.toHaveBeenCalled()
  })

  it('runs the action when the open vault cannot be read', async () => {
    // The action itself then says what is wrong
    showVault({
      key: 'work',
      readOpenKey: () => Promise.reject(new Error('gone')),
    })

    const result = await callAction(async () => ({ success: true, data: 1 }))

    expect(result).toEqual({ success: true, data: 1 })
  })
})
