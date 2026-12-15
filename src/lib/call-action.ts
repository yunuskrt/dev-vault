import type { ActionResult } from '@/actions/vault'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

export const callAction = async <T>(
  call: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> => {
  try {
    return await call()
  } catch {
    // Also for an answer that Next.js itself refuses, such as an error page
    return { success: false, error: UNREACHABLE_MESSAGE }
  }
}
