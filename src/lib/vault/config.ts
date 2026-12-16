import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { resolveInVault, toAbsolutePath } from '@/lib/filesystem/paths'
import { CONFIG_PATH } from '@/lib/vault/layout'
import { vaultConfigSchema } from '@/lib/vault/schema'
import { readSettings } from '@/lib/vault/settings'

export type VaultConfig = {
  schemaVersion: 1
  name: string
  autoCommit: boolean
  defaultBranch: string
}

const ENV_VAR = 'DEVVAULT_PATH'

// It wins over the vault that the setup remembered
export const isVaultPathSetByHand = (): boolean =>
  Boolean(process.env[ENV_VAR]?.trim())

const existingFolder = async (
  root: string,
  messages: { file: string; missing: string },
): Promise<string> => {
  const stats = await fs.stat(root).catch(() => null)

  if (!stats) throw new VaultError('VAULT_PATH_INVALID', messages.missing)
  if (!stats.isDirectory()) {
    throw new VaultError('VAULT_PATH_INVALID', messages.file)
  }

  return root
}

// Without the remembered vault: the seed script must never overwrite that
export const resolveEnvVaultPath = async (): Promise<string> => {
  const raw = process.env[ENV_VAR]?.trim()

  if (!raw) {
    throw new VaultError(
      'VAULT_PATH_UNSET',
      `${ENV_VAR} is not set. Add \`${ENV_VAR}=/absolute/path/to/your/vault\` to .env.local in the project root — see the README.`,
    )
  }

  return existingFolder(toAbsolutePath(raw), {
    file: `${ENV_VAR} points at a file, not a directory. Correct the path in .env.local and restart DevVault.`,
    missing: `${ENV_VAR} points at a directory that does not exist. If your vault is on another disk, connect it. If you moved it, correct the path in .env.local and restart DevVault. For a new vault, create the directory first.`,
  })
}

// Never falls back to the app's own folder, or items would land in it
export const resolveVaultPath = async (): Promise<string> => {
  if (isVaultPathSetByHand()) return resolveEnvVaultPath()

  const { vaultPath: remembered } = await readSettings()
  if (!remembered) {
    throw new VaultError(
      'VAULT_PATH_UNSET',
      "DevVault doesn't know where your vault is yet.",
    )
  }

  return existingFolder(remembered, {
    file: 'The path of your vault is a file, not a directory. Choose it again on the setup screen, or with `npm run devvault -- init`.',
    missing:
      "Your vault's directory does not exist. If it is on another disk, connect it. If you moved it, choose it again on the setup screen, or with `npm run devvault -- init`.",
  })
}

const defaults = (root: string): VaultConfig => ({
  schemaVersion: 1,
  name: path.basename(root),
  autoCommit: false,
  defaultBranch: 'main',
})

// The config file of a new vault
export const newVaultConfig = (root: string, defaultBranch = 'main'): string =>
  `${JSON.stringify({ ...defaults(root), defaultBranch }, null, 2)}\n`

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
