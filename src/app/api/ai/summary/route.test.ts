import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/ai/summary/route'
import { SUMMARY_LIMIT } from '@/lib/ai/summary'
import { modelAnswer, postRequest } from '@/lib/ai/test-answers'
import type { AiResult, AiSummary } from '@/types/ai'

const ITEM = { type: 'note', title: 'Docker networking', content: 'Bridges.' }

const post = (body: unknown): Promise<Response> =>
  POST(postRequest('/api/ai/summary', body))

const bodyOf = async (response: Response) =>
  (await response.json()) as AiResult<AiSummary>

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('OPENAI_API_KEY', 'sk-test')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('POST /api/ai/summary', () => {
  it('answers with the summary, never cached', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('How containers talk to each other.'),
    )

    const response = await post(ITEM)

    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await bodyOf(response)).toEqual({
      success: true,
      data: { summary: 'How containers talk to each other.' },
    })
  })

  it('refuses a summary that is too long', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('a'.repeat(SUMMARY_LIMIT + 1)),
    )

    expect(await bodyOf(await post(ITEM))).toMatchObject({
      error: { code: 'BAD_ANSWER' },
    })
  })

  it('asks for some text first when there is none', async () => {
    expect(
      await bodyOf(await post({ ...ITEM, title: ' ', content: '' })),
    ).toMatchObject({ error: { code: 'NOTHING_TO_SEND' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses an image with a 400', async () => {
    expect((await post({ ...ITEM, type: 'image' })).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
