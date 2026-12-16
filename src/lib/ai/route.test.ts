import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { AI_BODY_LIMIT_BYTES } from '@/lib/ai/config'
import { aiRoute } from '@/lib/ai/route'

const schema = z.object({ content: z.string() })
const MEGABYTE = 1024 * 1024

// A body that counts what was read of it, a megabyte at a time
const countedBody = (megabytes: number) => {
  const read = { chunks: 0 }
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (read.chunks === megabytes) {
          controller.close()
          return
        }
        read.chunks += 1
        controller.enqueue(new Uint8Array(MEGABYTE).fill(32))
      },
    },
    // Pulls only when asked, so the count is what the route read
    { highWaterMark: 0 },
  )
  return { read, stream }
}

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/api/ai/tags', {
    method: 'POST',
    body,
    headers,
    duplex: 'half',
  } as RequestInit)

beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'sk-test')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('aiRoute', () => {
  it('runs a request that fits', async () => {
    const run = vi.fn(async (input: { content: string }) => input.content)

    const response = await aiRoute(
      post(JSON.stringify({ content: 'hello' })),
      schema,
      run,
    )

    expect(await response.json()).toEqual({ success: true, data: 'hello' })
    expect(run).toHaveBeenCalledOnce()
  })

  it('refuses a body that says it is too large, without reading it', async () => {
    const { read, stream } = countedBody(1)
    const run = vi.fn()

    const response = await aiRoute(
      post(stream, { 'content-length': String(AI_BODY_LIMIT_BYTES + 1) }),
      schema,
      run,
    )

    // 200, as the routes answer every failure
    expect(response.status).toBe(200)
    expect((await response.json()).error.code).toBe('TOO_LONG')
    expect(read.chunks).toBe(0)
    expect(run).not.toHaveBeenCalled()
  })

  it('stops reading a body without a length once it passes the limit', async () => {
    const limitInMegabytes = AI_BODY_LIMIT_BYTES / MEGABYTE
    const { read, stream } = countedBody(limitInMegabytes + 10)
    const run = vi.fn()

    const response = await aiRoute(post(stream), schema, run)

    expect((await response.json()).error.code).toBe('TOO_LONG')
    // The stream may run a chunk ahead of the reader, never more
    expect(read.chunks).toBeLessThanOrEqual(limitInMegabytes + 2)
    expect(run).not.toHaveBeenCalled()
  })

  it('still calls a body that is not JSON invalid', async () => {
    const response = await aiRoute(post('{ not json'), schema, vi.fn())

    expect(response.status).toBe(400)
  })
})
