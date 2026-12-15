import { afterEach, describe, expect, it, vi } from 'vitest'

import { readApiKey } from '@/lib/ai/config'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('readApiKey', () => {
  it('is null without a key', () => {
    vi.stubEnv('OPENAI_API_KEY', undefined)
    expect(readApiKey()).toBeNull()
  })

  it('is null for a key of only spaces', () => {
    vi.stubEnv('OPENAI_API_KEY', '   \n')
    expect(readApiKey()).toBeNull()
  })

  it('trims the spaces around a key', () => {
    vi.stubEnv('OPENAI_API_KEY', '  sk-test \n')
    expect(readApiKey()).toBe('sk-test')
  })

  it('reads the key again on each call', () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-one')
    expect(readApiKey()).toBe('sk-one')
    vi.stubEnv('OPENAI_API_KEY', 'sk-two')
    expect(readApiKey()).toBe('sk-two')
  })
})
