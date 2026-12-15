import { aiItemSchema } from '@/lib/ai/item-text'
import { aiRoute } from '@/lib/ai/route'
import { summarize } from '@/lib/ai/summary'
import type { AiSummary } from '@/types/ai'

export const POST = (request: Request): Promise<Response> =>
  aiRoute(request, aiItemSchema, async (item, signal): Promise<AiSummary> => ({
    summary: await summarize(item, signal),
  }))
