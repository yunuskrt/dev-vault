import { describe, expect, it, vi } from 'vitest'

import { POST as ask } from '@/app/api/ai/ask/route'
import { POST as explain } from '@/app/api/ai/explain/route'
import { POST as optimize } from '@/app/api/ai/optimize/route'
import {
  errorAnswer,
  modelAnswer,
  neverAnswers,
  OTHER_SITE,
  postRequest,
} from '@/lib/ai/test-answers'
import { mockOpenAi } from '@/lib/ai/test-fetch'
import type { AiResult } from '@/types/ai'

// The three routes that answer in text follow the same rules

const SECRET = 'PRIVATE item text'
const QUESTION = 'PRIVATE question'

const bodyOf = async (response: Response) =>
  (await response.json()) as AiResult<unknown>

const { fetchMock } = mockOpenAi()

describe.each([
  {
    name: 'explain',
    POST: explain,
    item: { type: 'command', title: 'Prune', content: SECRET },
    wrong: { type: 'prompt' },
    empty: { content: '' },
    data: { explanation: 'The **answer**.' },
  },
  {
    name: 'optimize',
    POST: optimize,
    item: { type: 'prompt', title: 'Review', content: SECRET },
    wrong: { type: 'note' },
    empty: { content: '' },
    data: { prompt: 'The **answer**.' },
  },
  {
    name: 'ask',
    POST: ask,
    item: { type: 'note', title: 'N', content: SECRET, question: QUESTION },
    wrong: { question: '' },
    empty: { title: '', content: '' },
    data: { answer: 'The **answer**.' },
  },
])('POST /api/ai/$name', ({ name, POST, item, wrong, empty, data }) => {
  const post = (body: unknown, options?: Parameters<typeof postRequest>[2]) =>
    POST(postRequest(`/api/ai/${name}`, body, options))

  it('answers with the text, never cached', async () => {
    fetchMock.mockImplementationOnce(async () => modelAnswer('The **answer**.'))

    const response = await post(item)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await bodyOf(response)).toEqual({ success: true, data })
  })

  it('refuses another site, and sends nothing', async () => {
    expect((await post(item, OTHER_SITE)).status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['a body it has no use for', { ...item, ...wrong }],
    ['a link', { ...item, type: 'url' }],
    ['not JSON', '{'],
  ])('refuses %s with a 400, and sends nothing', async (_name, body) => {
    expect((await post(body)).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says AI is not set up without a key', async () => {
    vi.stubEnv('OPENAI_API_KEY', '')

    expect(await bodyOf(await post(item))).toMatchObject({
      error: { code: 'NO_KEY' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks for some text first when there is none', async () => {
    const response = await post({ ...item, ...empty })

    expect(response.status).toBe(200)
    expect(await bodyOf(response)).toMatchObject({
      error: { code: 'NOTHING_TO_SEND' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("gives OpenAI's error as ours, and logs nothing private", async () => {
    fetchMock.mockImplementationOnce(async () =>
      errorAnswer(401, {
        message: `It repeats: ${SECRET} ${QUESTION}`,
        code: 'invalid_api_key',
      }),
    )

    const body = await bodyOf(await post(item))

    expect(body).toMatchObject({ error: { code: 'KEY_REFUSED' } })
    expect(JSON.stringify(body)).not.toContain('PRIVATE')
    expect(console.error).toHaveBeenCalledOnce()
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      'PRIVATE',
    )
  })

  it("passes the browser's cancel on", async () => {
    const browser = new AbortController()
    let sentSignal: AbortSignal | undefined
    fetchMock.mockImplementationOnce(
      neverAnswers((signal) => {
        sentSignal = signal
        browser.abort()
      }),
    )

    const body = await bodyOf(await post(item, { signal: browser.signal }))

    expect(sentSignal?.aborted).toBe(true)
    expect(body).toMatchObject({ error: { code: 'CANCELLED' } })
  })
})
