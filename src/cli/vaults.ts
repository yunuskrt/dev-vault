import { UsageError } from '@/cli/init'
import type { Output } from '@/cli/output'
import { VaultError } from '@/lib/errors'
import { toShownPath } from '@/lib/filesystem/paths'
import { SETTINGS_ENV_FILE } from '@/lib/messages'
import { isVaultPathSetByHand } from '@/lib/vault/config'
import {
  forgetVault,
  listVaults,
  switchVault,
  type ListedVault,
  type VaultState,
} from '@/lib/vault/vault-list'

export type VaultsTools = { output: Output }

const STATE_NOTES: Record<VaultState, string> = {
  ready: '',
  missing: '  (missing)',
  'not-a-vault': '  (not a vault)',
}

const SET_BY_HAND = `\`DEVVAULT_PATH\` is set, so DevVault opens that folder, not the one marked here. Remove it from \`${SETTINGS_ENV_FILE}\` or your shell to use this list.`

const rowOf = (vault: ListedVault, width: number): string => {
  const mark = vault.isOpen ? '*' : ' '
  const name = vault.name.padEnd(width)
  return `${mark} ${name}  ${toShownPath(vault.path)}${STATE_NOTES[vault.state]}`
}

// The command to run goes with a name that matches nothing
const withListHint = async <T>(task: () => Promise<T>): Promise<T> => {
  try {
    return await task()
  } catch (error) {
    if (error instanceof VaultError && error.code === 'VAULT_NOT_LISTED') {
      throw new UsageError(`${error.message} \`devvault vaults\` lists them.`)
    }
    throw error
  }
}

export const vaults = async ({ output }: VaultsTools): Promise<number> => {
  const list = await listVaults()

  if (list.length === 0) {
    output.info(
      'No vault is set up yet. Run `devvault init` to create or connect one.',
    )
    return 0
  }

  const width = Math.max(...list.map((vault) => vault.name.length))
  for (const vault of list) output.info(rowOf(vault, width))

  if (isVaultPathSetByHand()) output.warning(SET_BY_HAND)
  else if (list.length > 1) {
    output.info('\n* is open. `devvault use <name>` opens another.')
  }
  return 0
}

export const use = async (
  target: string,
  { output }: VaultsTools,
): Promise<number> => {
  const vault = await withListHint(() => switchVault(target))

  output.success(`Opened ${vault.name}: ${toShownPath(vault.path)}`)
  output.info(
    'A running DevVault shows it on its next page. An AI tool keeps its vault until it starts `devvault mcp` again.',
  )
  return 0
}

export const forget = async (
  target: string,
  { output }: VaultsTools,
): Promise<number> => {
  const vault = await withListHint(() => forgetVault(target))

  output.success(
    `Forgot ${vault.name}. Its folder is still there: ${toShownPath(vault.path)}`,
  )
  return 0
}
