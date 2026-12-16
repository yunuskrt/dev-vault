import type { ActionResult } from '@/actions/vault'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

let runningActions = 0

export const isActionRunning = (): boolean => runningActions > 0

export const callAction = async <T>(
  call: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> => {
  runningActions += 1

  try {
    return await call()
  } catch {
    // Also for an answer that Next.js itself refuses, such as an error page
    return { success: false, error: UNREACHABLE_MESSAGE }
  } finally {
    runningActions -= 1
  }
}
