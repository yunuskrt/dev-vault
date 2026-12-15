import { askAboutItem, askSchema } from '@/lib/ai/ask'
import { aiRoute } from '@/lib/ai/route'
import type { AiAnswer } from '@/types/ai'

export const POST = (request: Request): Promise<Response> =>
  aiRoute(request, askSchema, async (input, signal): Promise<AiAnswer> => ({
    answer: await askAboutItem(input, signal),
  }))
