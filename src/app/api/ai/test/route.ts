import { checkConnection } from '@/lib/ai/connection'
import { readApiKey } from '@/lib/ai/config'
import { AiError, toAiError } from '@/lib/ai/errors'
import { isSameOrigin } from '@/lib/same-origin'
import type { AiConnection, AiResult } from '@/types/ai'

const HEADERS = { 'Cache-Control': 'no-store' }

const answer = (body: AiResult<AiConnection>, status = 200): Response =>
  Response.json(body, { status, headers: HEADERS })

// 200, as a browser logs any other status as an error in the console
const failure = (error: AiError): Response =>
  answer({
    success: false,
    error: { code: error.code, message: error.message },
  })

// A route, so it can be cancelled and doesn't hold up the Server Actions
export const POST = async (request: Request): Promise<Response> => {
  // Or another website could spend the user's credit
  if (!isSameOrigin(request)) {
    return answer(
      {
        success: false,
        error: {
          code: 'UNKNOWN',
          message: "This request didn't come from DevVault.",
        },
      },
      403,
    )
  }

  if (readApiKey() === null) return failure(new AiError('NO_KEY'))

  try {
    return answer({
      success: true,
      data: await checkConnection(request.signal),
    })
  } catch (error) {
    return failure(toAiError(error))
  }
}
