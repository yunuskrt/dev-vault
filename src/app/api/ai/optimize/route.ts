import { optimize, optimizeSchema } from '@/lib/ai/optimize'
import { aiRoute } from '@/lib/ai/route'
import type { AiOptimizedPrompt } from '@/types/ai'

export const POST = (request: Request): Promise<Response> =>
  aiRoute(
    request,
    optimizeSchema,
    async (item, signal): Promise<AiOptimizedPrompt> => ({
      prompt: await optimize(item, signal),
    }),
  )
