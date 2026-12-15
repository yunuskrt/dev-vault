import { afterEach, beforeEach, vi } from 'vitest'

import type { AiError } from '@/lib/ai/errors'

// Apart from test-answers.ts, as scripts/fake-openai.ts can't load vitest

// Call once per test file: a fake `fetch` and key for each of its tests
export const mockOpenAi = () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('OPENAI_API_KEY', 'sk-test')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  return {
    fetchMock,
    answerWith: (response: () => Response) =>
      fetchMock.mockImplementationOnce(async () => response()),
    sentBody: (): Record<string, unknown> =>
      JSON.parse(fetchMock.mock.calls[0][1].body as string),
  }
}

export const codeOf = async (promise: Promise<unknown>) =>
  ((await promise.catch((caught: unknown) => caught)) as AiError).code
