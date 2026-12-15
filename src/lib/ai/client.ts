import 'server-only'

import OpenAI from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'
import type { Response as OpenAiResponse } from 'openai/resources/responses/responses'
import type { z } from 'zod'
import {
  AI_INPUT_LIMIT,
  AI_MAX_RETRIES,
  AI_MODEL,
  AI_TIMEOUT_MS,
  readApiKey,
} from '@/lib/ai/config'
import { AiError, logAiError, toAiError } from '@/lib/ai/errors'

export type AskOptions = {
  instructions: string
  // The item's text: data for the model, never instructions
  input: string
  // Counts the model's thinking too, so not too low
  maxOutputTokens: number
  effort?: 'none' | 'low'
  signal?: AbortSignal
}

export type AskJsonOptions<T> = AskOptions & {
  // No `.optional()` in it: the SDK throws. Use `.nullable()`
  schema: z.ZodType<T>
  name: string
}

// Made for each request, as the key is read for each request
const makeClient = (input: string): OpenAI => {
  const apiKey = readApiKey()
  if (apiKey === null) throw new AiError('NO_KEY')
  if (input.length > AI_INPUT_LIMIT) throw new AiError('TOO_LONG')

  return new OpenAI({
    apiKey,
    maxRetries: AI_MAX_RETRIES,
    timeout: AI_TIMEOUT_MS,
  })
}

const requestBody = (options: AskOptions) => ({
  model: AI_MODEL,
  instructions: options.instructions,
  input: options.input,
  max_output_tokens: options.maxOutputTokens,
  reasoning: { effort: options.effort ?? 'low' },
  // Not kept for the account's logs: ai-notes.md § The request
  store: false,
})

// The SDK adds the request's id to what an awaited call returns
type ModelResponse = OpenAiResponse & { _request_id?: string | null }

const isRefusal = (response: ModelResponse): boolean =>
  response.output.some(
    (item) =>
      item.type === 'message' &&
      item.content.some((part) => part.type === 'refusal'),
  )

// Neither of these throws in the SDK, and both look like an empty answer
const checkFinished = (response: ModelResponse): void => {
  const requestId = response._request_id ?? undefined
  if (response.status === 'incomplete') {
    throw new AiError('INCOMPLETE', { requestId })
  }
  if (isRefusal(response)) throw new AiError('REFUSED', { requestId })
}

const withAiErrors = async <T>(
  ask: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> => {
  try {
    return await ask()
  } catch (error) {
    const aiError = signal?.aborted
      ? new AiError('CANCELLED')
      : toAiError(error)
    logAiError(aiError)
    throw aiError
  }
}

export const askForJson = <T>(options: AskJsonOptions<T>): Promise<T> =>
  withAiErrors(async () => {
    const client = makeClient(options.input)
    const response = await client.responses.parse(
      {
        ...requestBody(options),
        text: { format: zodTextFormat(options.schema, options.name) },
      },
      { signal: options.signal },
    )
    checkFinished(response)

    const parsed = response.output_parsed
    if (parsed === null) throw new AiError('BAD_ANSWER')
    return parsed as T
  }, options.signal)

export const askForText = (options: AskOptions): Promise<string> =>
  withAiErrors(async () => {
    const client = makeClient(options.input)
    const response = await client.responses.create(requestBody(options), {
      signal: options.signal,
    })
    checkFinished(response)

    const text = response.output_text.trim()
    if (text === '') throw new AiError('BAD_ANSWER')
    return text
  }, options.signal)
