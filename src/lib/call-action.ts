import type { ActionResult } from '@/types/actions'
import { UNREACHABLE_MESSAGE, VAULT_SWITCHED_MESSAGE } from '@/lib/messages'
import { isShownVaultStale, reloadAtDashboard } from '@/lib/shown-vault'

let runningActions = 0

export const isActionRunning = (): boolean => runningActions > 0

export const callAction = async <T>(
  call: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> => {
  runningActions += 1

  try {
    // Or a new item would land in a vault the page doesn't show
    if (await isShownVaultStale()) {
      reloadAtDashboard()
      return { success: false, error: VAULT_SWITCHED_MESSAGE }
    }
    return await call()
  } catch {
    // Also for an answer that Next.js itself refuses, such as an error page
    return { success: false, error: UNREACHABLE_MESSAGE }
  } finally {
    runningActions -= 1
  }
}
