import { explain, explainSchema } from '@/lib/ai/explain'
import { aiRoute } from '@/lib/ai/route'
import type { AiExplanation } from '@/types/ai'

export const POST = (request: Request): Promise<Response> =>
  aiRoute(
    request,
    explainSchema,
    async (item, signal): Promise<AiExplanation> => ({
      explanation: await explain(item, signal),
    }),
  )
