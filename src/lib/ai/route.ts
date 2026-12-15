import 'server-only'

import type { z } from 'zod'
import { readApiKey } from '@/lib/ai/config'
import { AiError, logAiError, toAiError } from '@/lib/ai/errors'
import { isSameOrigin } from '@/lib/same-origin'
import type { AiResult } from '@/types/ai'

const HEADERS = { 'Cache-Control': 'no-store' }

const answer = <T>(body: AiResult<T>, status = 200): Response =>
  Response.json(body, { status, headers: HEADERS })

const refuse = (message: string, status: number): Response =>
  answer({ success: false, error: { code: 'UNKNOWN', message } }, status)

// 200, as a browser logs any other status as an error in the console
const failure = (error: AiError): Response =>
  answer({
    success: false,
    error: { code: error.code, message: error.message },
  })

const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

// Every AI route: other sites, then the input, then the key, then OpenAI
export const aiRoute = async <I, T>(
  request: Request,
  schema: z.ZodType<I>,
  run: (input: I, signal: AbortSignal) => Promise<T>,
): Promise<Response> => {
  // Or another website could spend the user's credit
  if (!isSameOrigin(request)) {
    return refuse("This request didn't come from DevVault.", 403)
  }

  const input = schema.safeParse(await readJson(request))
  if (!input.success) return refuse("That request isn't valid.", 400)

  if (readApiKey() === null) return failure(new AiError('NO_KEY'))

  try {
    return answer({
      success: true,
      data: await run(input.data, request.signal),
    })
  } catch (error) {
    const aiError = toAiError(error)
    // Ours are logged where they are thrown; this is a vault error or a bug
    if (!(error instanceof AiError)) logAiError(aiError)
    return failure(aiError)
  }
}
