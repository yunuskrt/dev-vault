import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
} from 'openai'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { AiError, toAiError } from '@/lib/ai/errors'
import type { AiErrorCode } from '@/types/ai'

const apiError = (
  status: number,
  body: { code?: string; type?: string } = {},
): APIError =>
  APIError.generate(
    status,
    { error: { message: 'OpenAI says: private text', ...body } },
    undefined,
    new Headers({ 'x-request-id': 'req_123' }),
  )

const codeOf = (error: unknown): AiErrorCode => toAiError(error).code

describe('toAiError', () => {
  it.each([
    [401, {}, 'KEY_REFUSED'],
    [403, {}, 'NOT_ALLOWED'],
    [404, { code: 'model_not_found' }, 'MODEL_UNAVAILABLE'],
    [404, { code: 'not_found' }, 'UNKNOWN'],
    [429, { code: 'rate_limit_exceeded' }, 'RATE_LIMITED'],
    [429, { code: 'credit_balance_exhausted' }, 'NO_CREDIT'],
    [429, { code: 'project_spend_limit_exceeded' }, 'NO_CREDIT'],
    [429, { type: 'insufficient_quota' }, 'NO_CREDIT'],
    [500, {}, 'OPENAI_DOWN'],
    [503, {}, 'OPENAI_DOWN'],
    [400, {}, 'UNKNOWN'],
  ] as const)('gives %i %j as %s', (status, body, code) => {
    expect(codeOf(apiError(status, body))).toBe(code)
  })

  it('tells a timeout from a lost connection, though it is one too', () => {
    const timeout = new APIConnectionTimeoutError()
    expect(timeout).toBeInstanceOf(APIConnectionError)
    expect(codeOf(timeout)).toBe('TIMEOUT')
    expect(codeOf(new APIConnectionError({ message: 'down' }))).toBe('OFFLINE')
  })

  it('gives a cancel as CANCELLED', () => {
    expect(codeOf(new APIUserAbortError())).toBe('CANCELLED')
  })

  it('gives bad JSON and JSON of the wrong shape as BAD_ANSWER', () => {
    expect(codeOf(new SyntaxError('Unexpected token'))).toBe('BAD_ANSWER')
    const wrongShape = z.object({ tags: z.array(z.string()) }).safeParse({})
    expect(codeOf(wrongShape.error)).toBe('BAD_ANSWER')
  })

  it('gives anything else as UNKNOWN, and keeps an AiError as it is', () => {
    expect(codeOf(new Error('boom'))).toBe('UNKNOWN')
    const own = new AiError('TOO_LONG')
    expect(toAiError(own)).toBe(own)
  })

  it("keeps an unknown error's class name for the log, not its message", () => {
    const error = toAiError(new TypeError('the private input'))

    expect(error.details).toEqual({ errorName: 'TypeError' })
    expect(JSON.stringify(error.details)).not.toContain('private input')
    expect(toAiError('thrown text').details).toEqual({ errorName: 'string' })
  })

  it('names the limit that applied in TOO_LONG', () => {
    expect(new AiError('TOO_LONG').message).toContain('at most 100,000')
    expect(new AiError('TOO_LONG', { limit: 20_000 }).message).toContain(
      'at most 20,000',
    )
  })

  it('keeps the details for the log, and only our message', () => {
    const error = toAiError(apiError(429, { code: 'credit_balance_exhausted' }))

    expect(error.details).toEqual({
      status: 429,
      apiCode: 'credit_balance_exhausted',
      requestId: 'req_123',
    })
    expect(error.message).not.toContain('private text')
  })

  it('names the settings file where a key is set', () => {
    expect(new AiError('NO_KEY').message).toBe(
      "AI isn't set up. Add OPENAI_API_KEY to ~/.devvault/.env and restart DevVault.",
    )
    expect(toAiError(apiError(401)).message).toBe(
      'OpenAI refused the key. Check OPENAI_API_KEY in ~/.devvault/.env; a key set in the terminal wins over the file.',
    )
  })
})
