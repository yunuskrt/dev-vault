import { describe, expect, it } from 'vitest'
import { optimizeMessage } from '@/lib/ai-messages'

describe('optimizeMessage', () => {
  it('says when the prompt came back unchanged', () => {
    const state = { status: 'done', data: { prompt: 'Rate it.' } } as const

    expect(optimizeMessage(state, 'Rate it.\n')).toBe('No changes to suggest.')
    expect(optimizeMessage(state, 'Rate this.')).toBe('Optimized prompt ready.')
  })

  it("gives a failure's own message", () => {
    const error = { code: 'TOO_LONG', message: 'At most 20,000.' } as const

    expect(optimizeMessage({ status: 'failed', error }, '')).toBe(
      'At most 20,000.',
    )
  })
})
