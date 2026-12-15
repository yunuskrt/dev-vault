import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { seedVault } from '@scripts/seed-vault'
import { POST } from '@/app/api/ai/tags/route'
import type { AiResult, AiTags } from '@/types/ai'

const SITE = 'http://localhost:3000'
const SECRET = 'PRIVATE item text'
const ITEM = { type: 'snippet', title: 'useDebounce', content: SECRET }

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

const post = (
  body: unknown,
  options: { origin?: string; site?: string; signal?: AbortSignal } = {},
): Promise<Response> =>
  POST(
    new Request(`${SITE}/api/ai/tags`, {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: options.origin ?? SITE,
        'sec-fetch-site': options.site ?? 'same-origin',
        'content-type': 'application/json',
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
      signal: options.signal,
    }),
  )

const bodyOf = async (response: Response) =>
  (await response.json()) as AiResult<AiTags>

let root: string
let fetchMock: ReturnType<typeof vi.fn>
const originalPath = process.env.DEVVAULT_PATH

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-aitags-'))
  await seedVault(root)
  process.env.DEVVAULT_PATH = root
})

afterAll(async () => {
  process.env.DEVVAULT_PATH = originalPath
  await fs.rm(root, { recursive: true, force: true })
})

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

describe('POST /api/ai/tags', () => {
  it("answers with cleaned tags, and sends the vault's own", async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('{"tags":["#Hooks","react","debounce"]}'),
    )

    const response = await post({ ...ITEM, tags: ['react'] })

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await bodyOf(response)).toEqual({
      success: true,
      data: { tags: ['hooks', 'debounce'] },
    })
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body as string)
    expect(sent.input).toContain(
      "The vault's tags, most used first: docker, git, react",
    )
  })

  it('refuses another site, and sends nothing', async () => {
    const response = await post(ITEM, {
      origin: 'https://evil.example',
      site: 'cross-site',
    })

    expect(response.status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['not JSON', '{'],
    ['a link', { ...ITEM, type: 'url' }],
    ['no title field', { type: 'note', content: 'x' }],
  ])('refuses %s with a 400, and sends nothing', async (_name, body) => {
    const response = await post(body)

    expect(response.status).toBe(400)
    expect((await bodyOf(response)).success).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says AI is not set up without a key', async () => {
    vi.stubEnv('OPENAI_API_KEY', '')

    expect(await bodyOf(await post(ITEM))).toMatchObject({
      error: { code: 'NO_KEY' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks for some text first when there is none', async () => {
    const body = await bodyOf(await post({ ...ITEM, title: '', content: '' }))

    expect(body).toMatchObject({ error: { code: 'NOTHING_TO_SEND' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("gives OpenAI's error as ours, and logs no item text", async () => {
    fetchMock.mockImplementation(async () =>
      Response.json(
        {
          error: { message: `It repeats: ${SECRET}`, code: 'invalid_api_key' },
        },
        { status: 401 },
      ),
    )

    const body = await bodyOf(await post(ITEM))

    expect(body).toMatchObject({ error: { code: 'KEY_REFUSED' } })
    expect(JSON.stringify(body)).not.toContain(SECRET)
    // Logged once, by the client, not again by the route
    expect(console.error).toHaveBeenCalledOnce()
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      SECRET,
    )
  })

  it('logs a vault it cannot read, and sends nothing', async () => {
    process.env.DEVVAULT_PATH = path.join(root, 'missing')

    try {
      const body = await bodyOf(await post(ITEM))

      expect(body).toMatchObject({ error: { code: 'UNKNOWN' } })
      expect(console.error).toHaveBeenCalledWith(
        '[devvault] AI request failed',
        { code: 'UNKNOWN', errorName: 'VaultError' },
      )
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      process.env.DEVVAULT_PATH = root
    }
  })

  it("passes the browser's cancel on", async () => {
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

    const body = await bodyOf(await post(ITEM, { signal: browser.signal }))

    expect(sentSignal?.aborted).toBe(true)
    expect(body).toMatchObject({ error: { code: 'CANCELLED' } })
  })
})
