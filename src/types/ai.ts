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
  'NOTHING_TO_SEND',
  'CANCELLED',
  'UNKNOWN',
] as const

export type AiErrorCode = (typeof AI_ERROR_CODES)[number]

export type AiResult<T> =
  { success: true; data: T } | { success: false; error: AiFailure }

export type AiFailure = { code: AiErrorCode; message: string }

export type AiConnection = { model: string; ms: number }

export type AiRequestState<T> =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; data: T }
  | { status: 'failed'; error: AiFailure }

// Only these have text the model can read
export const AI_ITEM_TYPES = ['snippet', 'command', 'prompt', 'note'] as const

export type AiItemType = (typeof AI_ITEM_TYPES)[number]

// The text a suggestion is made from: the item's, or a form's
export type AiItemInput = {
  type: AiItemType
  title: string
  description: string
  content: string
  language: string
  tags: string[]
}

export const AI_QUESTION_LIMIT = 500

export type AiQuestionInput = AiItemInput & { question: string }

export type AiTags = { tags: string[] }

export type AiSummary = { summary: string }

export type AiExplanation = { explanation: string }

export type AiOptimizedPrompt = { prompt: string }

export type AiAnswer = { answer: string }

// Failures a second try can mend; others say what to change first
export const AI_RETRY_CODES: readonly AiErrorCode[] = [
  'RATE_LIMITED',
  'TIMEOUT',
  'OFFLINE',
  'OPENAI_DOWN',
  'INCOMPLETE',
  'BAD_ANSWER',
  'UNKNOWN',
]
