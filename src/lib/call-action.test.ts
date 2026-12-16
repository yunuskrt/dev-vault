import { describe, expect, it } from 'vitest'

import type { ActionResult } from '@/types/actions'
import { callAction, isActionRunning } from '@/lib/call-action'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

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
})
