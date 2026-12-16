import { toShownPath } from '@/lib/filesystem/paths'
import { isVaultPathSetByHand } from '@/lib/vault/config'

export const vaultLine = (root: string): string => {
  const from = isVaultPathSetByHand() ? ', from DEVVAULT_PATH' : ''
  return `Vault: ${toShownPath(root)}${from}`
}
