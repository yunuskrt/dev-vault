import 'server-only'

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'
import { CONFIG_PATH } from '@/lib/vault/layout'
import { vaultConfigSchema } from '@/lib/vault/schema'

export type VaultConfig = {
  schemaVersion: 1
  name: string
  autoCommit: boolean
  defaultBranch: string
}

const ENV_VAR = 'DEVVAULT_PATH'

// Never falls back to the app's own folder, or items would land in it
export const resolveVaultPath = async (): Promise<string> => {
  const raw = process.env[ENV_VAR]?.trim()

  if (!raw) {
    throw new VaultError(
      'VAULT_PATH_UNSET',
      `${ENV_VAR} is not set. Add \`${ENV_VAR}=/absolute/path/to/your/vault\` to .env.local in the project root — see the README.`,
    )
  }

  // Only a shell expands `~`
  const expanded = raw.startsWith('~/')
    ? path.join(os.homedir(), raw.slice(2))
    : raw
  const root = path.resolve(expanded)

  try {
    const stats = await fs.stat(root)
    if (!stats.isDirectory()) {
      throw new VaultError(
        'VAULT_PATH_INVALID',
        `${ENV_VAR} points at a file, not a directory. Correct the path in .env.local and restart DevVault.`,
      )
    }
  } catch (error) {
    if (error instanceof VaultError) throw error
    throw new VaultError(
      'VAULT_PATH_INVALID',
      `${ENV_VAR} points at a directory that does not exist. If your vault is on another disk, connect it. If you moved it, correct the path in .env.local and restart DevVault. For a new vault, create the directory first.`,
    )
  }

  return root
}

const defaults = (root: string): VaultConfig => ({
  schemaVersion: 1,
  name: path.basename(root),
  autoCommit: false,
  defaultBranch: 'main',
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// A missing config is fine. A broken one throws, so no setting is guessed
export const readVaultConfig = async (root: string): Promise<VaultConfig> => {
  let raw: string

  try {
    raw = await fs.readFile(resolveInVault(root, CONFIG_PATH), 'utf8')
  } catch {
    return defaults(root)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new VaultError('CONFIG_INVALID', `${CONFIG_PATH} is not valid JSON.`)
  }

  // Or `[]` or a string would spread to nothing and pass as the defaults
  const result = isRecord(parsed)
    ? vaultConfigSchema.safeParse({ ...defaults(root), ...parsed })
    : null

  if (!result?.success) {
    throw new VaultError(
      'CONFIG_INVALID',
      `${CONFIG_PATH} is not a valid vault config.`,
    )
  }

  return result.data
}
