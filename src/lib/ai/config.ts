import 'server-only'

export const AI_MODEL = 'gpt-6-luna'

// About a quarter of a cent to read: ai-notes.md § Cost and length
export const AI_INPUT_LIMIT = 100_000

// The SDK's own are 10 minutes and two retries, even with no credit
export const AI_TIMEOUT_MS = 60_000
export const AI_MAX_RETRIES = 1

// ITEM_LIMITS.content at up to 3 bytes a character, plus JSON
export const AI_BODY_LIMIT_BYTES = 4 * 1024 * 1024

// Room for a few paragraphs: what Explain and Ask write
export const AI_ANSWER_MAX_TOKENS = 2_000

// Read on each request, as a key of only spaces looks like a wrong one
export const readApiKey = (): string | null =>
  process.env.OPENAI_API_KEY?.trim() || null
