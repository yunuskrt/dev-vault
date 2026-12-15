import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AiError } from '@/lib/ai/errors'
import { SUMMARY_LIMIT, summarize } from '@/lib/ai/summary'
import type { AiItemInput } from '@/types/ai'

const ITEM: AiItemInput = {
  type: 'note',
  title: 'Docker networking',
  description: '',
  content: 'PRIVATE notes on bridges',
  language: '',
  tags: [],
}

const modelAnswer = (text: string) =>
  Response.json({
    id: 'resp_1',
    object: 'response',
    created_at: 0,
    model: 'gpt-6-luna',
    status: 'completed',
    output: [
      {
        type: 'message',
        id: 'msg_1',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
  })

let fetchMock: ReturnType<typeof vi.fn>

const codeOf = async (promise: Promise<unknown>) =>
  ((await promise.catch((caught: unknown) => caught)) as AiError).code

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

describe('summarize', () => {
  it('gives the answer on one line, with low effort', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('  How Docker networks\n  connect containers.  '),
    )

    await expect(summarize(ITEM)).resolves.toBe(
      'How Docker networks connect containers.',
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string)
    expect(body.reasoning).toEqual({ effort: 'low' })
    expect(body.input).toContain('PRIVATE notes on bridges')
    expect(body.instructions).not.toContain('PRIVATE')
  })

  it('refuses a summary over the limit, and never cuts it', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('a'.repeat(SUMMARY_LIMIT + 1)),
    )

    await expect(codeOf(summarize(ITEM))).resolves.toBe('BAD_ANSWER')
    expect(console.error).toHaveBeenCalledWith('[devvault] AI request failed', {
      code: 'BAD_ANSWER',
    })
  })

  it('accepts a summary at the limit', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('a'.repeat(SUMMARY_LIMIT)),
    )

    await expect(summarize(ITEM)).resolves.toHaveLength(SUMMARY_LIMIT)
  })

  it('sends nothing for an item with no title and no text', async () => {
    await expect(
      codeOf(summarize({ ...ITEM, title: '', content: ' ' })),
    ).resolves.toBe('NOTHING_TO_SEND')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
