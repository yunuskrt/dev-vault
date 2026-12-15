import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/ai/test/route'
import { AI_MODEL } from '@/lib/ai/config'
import { checkConnection } from '@/lib/ai/connection'
import type { AiConnection, AiResult } from '@/types/ai'

// The client checks the key too, so this shows the route's own check
vi.mock('@/lib/ai/connection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ai/connection')>()
  return { checkConnection: vi.fn(actual.checkConnection) }
})

const KEY = 'sk-secret-test-key'
const SITE = 'http://localhost:3000'

const goodAnswer = () =>
  Response.json({
    id: 'resp_1',
    object: 'response',
    created_at: 0,
    model: AI_MODEL,
    status: 'completed',
    output: [
      {
        type: 'message',
        id: 'msg_1',
        role: 'assistant',
        status: 'completed',
        content: [
          { type: 'output_text', text: '{"ok":true}', annotations: [] },
        ],
      },
    ],
  })

const refusedKey = () =>
  Response.json(
    {
      error: { message: 'OpenAI says: private text', code: 'invalid_api_key' },
    },
    { status: 401 },
  )

const post = (
  options: { origin?: string; site?: string; signal?: AbortSignal } = {},
): Promise<Response> =>
  POST(
    new Request(`${SITE}/api/ai/test`, {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: options.origin ?? SITE,
        'sec-fetch-site': options.site ?? 'same-origin',
      },
      signal: options.signal,
    }),
  )

const bodyOf = async (response: Response) =>
  (await response.json()) as AiResult<AiConnection>

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.mocked(checkConnection).mockClear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('OPENAI_API_KEY', KEY)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('POST /api/ai/test', () => {
  it('answers with the model and the time, never cached', async () => {
    fetchMock.mockImplementationOnce(async () => goodAnswer())

    const response = await post()
    const body = await bodyOf(response)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(body.success).toBe(true)
    if (!body.success) return
    expect(body.data.model).toBe(AI_MODEL)
    expect(body.data.ms).toBeGreaterThanOrEqual(0)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('refuses a request from another site, and sends nothing', async () => {
    const response = await post({
      origin: 'https://evil.example',
      site: 'cross-site',
    })

    expect(response.status).toBe(403)
    expect((await bodyOf(response)).success).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says AI is not set up without a key, and sends nothing', async () => {
    vi.stubEnv('OPENAI_API_KEY', '   ')

    const response = await post()
    const body = await bodyOf(response)

    expect(response.status).toBe(200)
    expect(body).toMatchObject({ success: false, error: { code: 'NO_KEY' } })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(checkConnection).not.toHaveBeenCalled()
  })

  it("gives OpenAI's error as our code and our message", async () => {
    fetchMock.mockImplementationOnce(async () => refusedKey())

    const response = await post()
    const body = await bodyOf(response)

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      success: false,
      error: { code: 'KEY_REFUSED' },
    })
    expect(JSON.stringify(body)).not.toContain('private text')
    expect(JSON.stringify(body)).not.toContain(KEY)
  })

  it("passes the browser's cancel on to OpenAI", async () => {
    const browser = new AbortController()
    let sentSignal: AbortSignal | undefined
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          sentSignal = init.signal ?? undefined
          sentSignal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
          browser.abort()
        }),
    )

    const body = await bodyOf(await post({ signal: browser.signal }))

    expect(sentSignal?.aborted).toBe(true)
    expect(body).toMatchObject({ success: false, error: { code: 'CANCELLED' } })
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
