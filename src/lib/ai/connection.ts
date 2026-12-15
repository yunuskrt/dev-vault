import 'server-only'

import { z } from 'zod'
import { askForJson } from '@/lib/ai/client'
import { AI_MODEL } from '@/lib/ai/config'
import type { AiConnection } from '@/types/ai'

const INSTRUCTIONS = 'This is a connection check. Answer with ok set to true.'

const answerSchema = z.object({ ok: z.boolean() })

// About 50 tokens, with no thinking, so a click costs far below a cent
export const checkConnection = async (
  signal?: AbortSignal,
): Promise<AiConnection> => {
  const startedAt = performance.now()
  await askForJson({
    instructions: INSTRUCTIONS,
    input: 'ping',
    maxOutputTokens: 100,
    effort: 'none',
    schema: answerSchema,
    name: 'connection_check',
    signal,
  })
  return { model: AI_MODEL, ms: Math.round(performance.now() - startedAt) }
}
