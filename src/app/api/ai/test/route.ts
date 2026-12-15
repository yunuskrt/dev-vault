import { z } from 'zod'
import { checkConnection } from '@/lib/ai/connection'
import { aiRoute } from '@/lib/ai/route'

// A route, so it can be cancelled and doesn't hold up the Server Actions
export const POST = (request: Request): Promise<Response> =>
  aiRoute(request, z.unknown(), (_input, signal) => checkConnection(signal))
