import { VAULT_PATH_UNSET_MESSAGE } from '@/lib/errors'

// Next logs it from the pages while the layout shows the setup screen
const isUnsetVaultLog = (line: string): boolean =>
  line.includes('VaultError') && line.includes(VAULT_PATH_UNSET_MESSAGE)

// True for a line of Next's error output that the terminal should show
export const createAppLogFilter = (): ((line: string) => boolean) => {
  let isSkipping = false
  return (line) => {
    if (isUnsetVaultLog(line)) {
      isSkipping = true
      return false
    }
    // Its stack and keys are indented, and a lone `}` closes them
    if (isSkipping && (/^\s/.test(line) || line === '}')) return false
    isSkipping = false
    return true
  }
}
