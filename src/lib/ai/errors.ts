import 'server-only'

import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
  AuthenticationError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
} from 'openai'
import { z } from 'zod'
import { AI_INPUT_LIMIT, AI_MODEL } from '@/lib/ai/config'
import { AI_NO_KEY_MESSAGE, SETTINGS_ENV_FILE } from '@/lib/messages'
import type { AiErrorCode } from '@/types/ai'

const tooLongMessage = (limit: number): string =>
  `This is too long to send to OpenAI: at most ${limit.toLocaleString('en')} characters.`

const AI_MESSAGES: Record<AiErrorCode, string> = {
  NO_KEY: AI_NO_KEY_MESSAGE,
  KEY_REFUSED: `OpenAI refused the key. Check OPENAI_API_KEY in ${SETTINGS_ENV_FILE}; a key set in the terminal wins over the file.`,
  NOT_ALLOWED: "This key, or this country, isn't allowed to use OpenAI.",
  MODEL_UNAVAILABLE: `This key can't use ${AI_MODEL}.`,
  NO_CREDIT:
    "OpenAI has no credit left for this key, or a spending limit was reached. Trying again won't help.",
  RATE_LIMITED: 'Too many requests to OpenAI. Try again in a minute.',
  TIMEOUT: 'OpenAI took too long to answer. Try again.',
  OFFLINE: "OpenAI can't be reached. Check your connection.",
  OPENAI_DOWN: 'OpenAI has a problem right now. Try again later.',
  INCOMPLETE: "The answer was cut off, so it isn't shown. Try again.",
  REFUSED: 'The model declined to answer this.',
  BAD_ANSWER: "The answer couldn't be read. Try again.",
  TOO_LONG: tooLongMessage(AI_INPUT_LIMIT),
  NOTHING_TO_SEND: 'Add a title or some text first.',
  CANCELLED: 'Cancelled.',
  UNKNOWN: 'The AI request failed. Try again.',
}

// Billing codes come in `code`; the older one may come in `type`
const BILLING_CODES = new Set([
  'credit_balance_exhausted',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'api_key_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
  'insufficient_quota',
])

type AiErrorDetails = {
  status?: number
  apiCode?: string
  requestId?: string
  errorName?: string
  // Only for `TOO_LONG`, when a feature's own limit is lower
  limit?: number
}

// Only our own message reaches the user; OpenAI's may repeat the input
export class AiError extends Error {
  readonly code: AiErrorCode
  readonly details: AiErrorDetails

  constructor(code: AiErrorCode, details: AiErrorDetails = {}) {
    super(
      code === 'TOO_LONG' && details.limit !== undefined
        ? tooLongMessage(details.limit)
        : AI_MESSAGES[code],
    )
    this.name = 'AiError'
    this.code = code
    this.details = details
  }
}

const isBilling = (error: APIError): boolean =>
  BILLING_CODES.has(error.code ?? '') || BILLING_CODES.has(error.type ?? '')

const codeForApiError = (error: APIError): AiErrorCode => {
  if (error instanceof APIUserAbortError) return 'CANCELLED'
  // A timeout is a kind of connection error, so it is checked first
  if (error instanceof APIConnectionTimeoutError) return 'TIMEOUT'
  if (error instanceof APIConnectionError) return 'OFFLINE'
  if (error instanceof AuthenticationError) return 'KEY_REFUSED'
  if (error instanceof PermissionDeniedError) return 'NOT_ALLOWED'
  if (error instanceof NotFoundError && error.code === 'model_not_found')
    return 'MODEL_UNAVAILABLE'
  if (error instanceof RateLimitError)
    return isBilling(error) ? 'NO_CREDIT' : 'RATE_LIMITED'
  if (error.status !== undefined && error.status >= 500) return 'OPENAI_DOWN'
  return 'UNKNOWN'
}

export const toAiError = (error: unknown): AiError => {
  if (error instanceof AiError) return error
  if (error instanceof APIError) {
    return new AiError(codeForApiError(error), {
      status: error.status,
      apiCode: error.code ?? error.type ?? undefined,
      requestId: error.requestID ?? undefined,
    })
  }
  if (error instanceof SyntaxError || error instanceof z.ZodError) {
    return new AiError('BAD_ANSWER')
  }
  // The class name traces the cause; the message may hold the input
  const errorName = error instanceof Error ? error.name : typeof error
  return new AiError('UNKNOWN', { errorName })
}

// The user's own doing, not a failure worth a log line
const QUIET_CODES = new Set<AiErrorCode>([
  'CANCELLED',
  'NO_KEY',
  'TOO_LONG',
  'NOTHING_TO_SEND',
])

// Never the key, the input or OpenAI's own message
export const logAiError = (error: AiError): void => {
  if (QUIET_CODES.has(error.code)) return
  console.error('[devvault] AI request failed', {
    code: error.code,
    ...error.details,
  })
}
