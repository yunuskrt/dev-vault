// The browser may import this file: no server code, only shapes

export const AI_ERROR_CODES = [
  'NO_KEY',
  'KEY_REFUSED',
  'NOT_ALLOWED',
  'MODEL_UNAVAILABLE',
  'NO_CREDIT',
  'RATE_LIMITED',
  'TIMEOUT',
  'OFFLINE',
  'OPENAI_DOWN',
  'INCOMPLETE',
  'REFUSED',
  'BAD_ANSWER',
  'TOO_LONG',
  'CANCELLED',
  'UNKNOWN',
] as const

export type AiErrorCode = (typeof AI_ERROR_CODES)[number]

export type AiResult<T> =
  | { success: true; data: T }
  | { success: false; error: { code: AiErrorCode; message: string } }
