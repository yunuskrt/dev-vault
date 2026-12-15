import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { askForJson, askForText } from '@/lib/ai/client'
import { AI_INPUT_LIMIT } from '@/lib/ai/config'
import { AiError } from '@/lib/ai/errors'
import type { AiErrorCode } from '@/types/ai'

const KEY = 'sk-secret-test-key'
const INPUT = 'My private note about the server'
const TAGS = z.object({ tags: z.array(z.string()) })

type Part =
  { type: 'output_text'; text: string } | { type: 'refusal'; refusal: string }

const modelAnswer = (
  parts: Part[],
  status: 'completed' | 'incomplete' = 'completed',
) =>
  Response.json(
    {
      id: 'resp_1',
      object: 'response',
      created_at: 0,
      model: 'gpt-6-luna',
      status,
      output: [
        {
          type: 'message',
          id: 'msg_1',
          role: 'assistant',
          status,
          content: parts.map((part) =>
            part.type === 'output_text' ? { ...part, annotations: [] } : part,
          ),
        },
      ],
    },
    { headers: { 'x-request-id': 'req_ok' } },
  )

const text = (value: string): Part => ({ type: 'output_text', text: value })

const failure = (status: number, error: { code?: string; type?: string }) =>
  Response.json(
    { error: { message: `OpenAI repeats: ${INPUT}`, ...error } },
    {
      status,
      // So the one retry doesn't wait
      headers: { 'x-request-id': 'req_bad', 'retry-after-ms': '0' },
    },
  )

let fetchMock: ReturnType<typeof vi.fn>

const answerWith = (...responses: (() => Response)[]) => {
  for (const response of responses) {
    fetchMock.mockImplementationOnce(async () => response())
  }
}

const sentBody = (call = 0): Record<string, unknown> =>
  JSON.parse(fetchMock.mock.calls[call][1].body as string)

const ask = (options: { input?: string; signal?: AbortSignal } = {}) =>
  askForJson({
    instructions: 'Suggest tags.',
    input: options.input ?? INPUT,
    maxOutputTokens: 500,
    schema: TAGS,
    name: 'tags',
    signal: options.signal,
  })

const failsWith = async (promise: Promise<unknown>, code: AiErrorCode) => {
  const error = await promise.catch((caught: unknown) => caught)
  expect(error).toBeInstanceOf(AiError)
  expect((error as AiError).code).toBe(code)
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('OPENAI_API_KEY', KEY)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('askForJson', () => {
  it('gives the checked answer', async () => {
    answerWith(() => modelAnswer([text('{"tags":["docker","network"]}')]))

    await expect(ask()).resolves.toEqual({ tags: ['docker', 'network'] })
  })

  it('sends the model, the limit, the schema and store: false', async () => {
    answerWith(() => modelAnswer([text('{"tags":[]}')]))
    await ask()

    expect(sentBody()).toMatchObject({
      model: 'gpt-6-luna',
      instructions: 'Suggest tags.',
      input: INPUT,
      max_output_tokens: 500,
      reasoning: { effort: 'low' },
      store: false,
      text: { format: { type: 'json_schema', name: 'tags' } },
    })
    const headers = new Headers(fetchMock.mock.calls[0][1].headers)
    expect(headers.get('authorization')).toBe(`Bearer ${KEY}`)
  })

  it('never shows an answer that was cut off', async () => {
    answerWith(() => modelAnswer([text('{"tags":["doc')], 'incomplete'))
    await failsWith(ask(), 'INCOMPLETE')
  })

  it('reports a refusal, not an empty answer', async () => {
    answerWith(() => modelAnswer([{ type: 'refusal', refusal: 'No.' }]))
    await failsWith(ask(), 'REFUSED')
  })

  it('refuses JSON that is broken or of the wrong shape', async () => {
    answerWith(() => modelAnswer([text('{"tags": [')]))
    await failsWith(ask(), 'BAD_ANSWER')

    answerWith(() => modelAnswer([text('{"labels":["a"]}')]))
    await failsWith(ask(), 'BAD_ANSWER')
  })

  it('gives a refused key as KEY_REFUSED, without a retry', async () => {
    answerWith(() => failure(401, { code: 'invalid_api_key' }))

    await failsWith(ask(), 'KEY_REFUSED')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('tries once more when the credit is gone, then gives up', async () => {
    const noCredit = () => failure(429, { code: 'credit_balance_exhausted' })
    answerWith(noCredit, noCredit, noCredit)

    await failsWith(ask(), 'NO_CREDIT')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gives a cancelled request as CANCELLED', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    )

    const asking = ask({ signal: controller.signal })
    controller.abort()

    await failsWith(asking, 'CANCELLED')
    expect(console.error).not.toHaveBeenCalled()
  })

  it('gives a lost connection as OFFLINE, after one more try', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))

    await failsWith(ask(), 'OFFLINE')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('stops waiting after 60 seconds, and tries once more', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    )

    const asking = ask()
    const outcome = failsWith(asking, 'TIMEOUT')
    await vi.advanceTimersByTimeAsync(59_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2 * 60_000 + 10_000)

    await outcome
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('sends nothing without a key, or with only spaces', async () => {
    vi.stubEnv('OPENAI_API_KEY', '  ')

    await failsWith(ask(), 'NO_KEY')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends nothing over the limit, and accepts the limit itself', async () => {
    await failsWith(ask({ input: 'x'.repeat(AI_INPUT_LIMIT + 1) }), 'TOO_LONG')
    expect(fetchMock).not.toHaveBeenCalled()

    answerWith(() => modelAnswer([text('{"tags":[]}')]))
    await expect(ask({ input: 'x'.repeat(AI_INPUT_LIMIT) })).resolves.toEqual({
      tags: [],
    })
  })

  it('logs the code and the request id, never the key or the text', async () => {
    answerWith(() => failure(401, { code: 'invalid_api_key' }))
    await ask().catch(() => {})

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls)
    expect(logged).toContain('KEY_REFUSED')
    expect(logged).toContain('req_bad')
    expect(logged).not.toContain(KEY)
    expect(logged).not.toContain(INPUT)
  })
})

describe('askForText', () => {
  const askText = () =>
    askForText({
      instructions: 'Explain.',
      input: INPUT,
      maxOutputTokens: 1000,
      effort: 'none',
    })

  it('gives the text, with no format and the effort asked for', async () => {
    answerWith(() => modelAnswer([text('  It restarts the server.\n')]))

    await expect(askText()).resolves.toBe('It restarts the server.')
    expect(sentBody().text).toBeUndefined()
    expect(sentBody()).toMatchObject({ reasoning: { effort: 'none' } })
  })

  it('refuses an empty answer and one that was cut off', async () => {
    answerWith(() => modelAnswer([text('   ')]))
    await failsWith(askText(), 'BAD_ANSWER')

    answerWith(() => modelAnswer([text('It restarts the')], 'incomplete'))
    await failsWith(askText(), 'INCOMPLETE')
  })
})
