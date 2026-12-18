import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { isSamePath, toAbsolutePath, toShownPath } from '@/lib/filesystem/paths'
import { assertNotSetByHand, readVaultConfig } from '@/lib/vault/config'
import {
  forgetVaultPath,
  listedPaths,
  readSettings,
  saveVaultPath,
} from '@/lib/vault/settings'
import { checkFolder, inspectFolder } from '@/lib/vault/setup'

export type VaultState = 'ready' | 'missing' | 'not-a-vault'

export type ListedVault = {
  path: string
  name: string
  // The one that setup saved: `DEVVAULT_PATH` can still win over it
  isOpen: boolean
  state: VaultState
}

const MISSING =
  "That vault's folder is missing. If it is on another disk, connect it, then try again."

const stateOf = async (root: string): Promise<VaultState> => {
  if (!(await fs.stat(root).catch(() => null))) return 'missing'

  try {
    return (await inspectFolder(root)).kind === 'vault'
      ? 'ready'
      : 'not-a-vault'
  } catch {
    return 'not-a-vault'
  }
}

// From its config, so a vault has the same name on every computer
const nameOf = async (root: string, state: VaultState): Promise<string> => {
  if (state !== 'ready') return path.basename(root)

  try {
    return (await readVaultConfig(root)).name
  } catch {
    return path.basename(root)
  }
}

export const listVaults = async (): Promise<ListedVault[]> => {
  const settings = await readSettings()

  return Promise.all(
    listedPaths(settings).map(async (root) => {
      const state = await stateOf(root)
      return {
        path: root,
        name: await nameOf(root, state),
        isOpen: Boolean(
          settings.vaultPath && isSamePath(root, settings.vaultPath),
        ),
        state,
      }
    }),
  )
}

const isPath = (target: string): boolean =>
  /^~($|[/\\])/.test(target) || /[/\\]/.test(target) || target.startsWith('.')

const notListed = (message: string): VaultError =>
  new VaultError('VAULT_NOT_LISTED', message)

// A name that two vaults share could open the wrong one, so it is refused
const findVault = (
  target: string,
  vaults: readonly ListedVault[],
): ListedVault => {
  if (isPath(target)) {
    const root = toAbsolutePath(target)
    const found = vaults.find((vault) => isSamePath(vault.path, root))
    if (found) return found
    throw notListed(
      "That folder isn't in your list of vaults. Add it with `devvault init` first.",
    )
  }

  const named = vaults.filter(
    (vault) => vault.name.toLowerCase() === target.toLowerCase(),
  )
  if (named.length === 1) return named[0]
  if (named.length === 0) {
    throw notListed(`No vault in your list is called "${target}".`)
  }

  const folders = named.map((vault) => toShownPath(vault.path)).join(' and ')
  throw notListed(
    `${named.length} vaults are called "${target}": ${folders}. Name its folder instead.`,
  )
}

// Checked as setup checks a vault to use, so both accept the same folders
export const switchVault = async (target: string): Promise<ListedVault> => {
  assertNotSetByHand()
  const vault = findVault(target, await listVaults())
  if (vault.isOpen) return vault

  if (vault.state === 'missing') {
    throw new VaultError('FOLDER_REFUSED', MISSING)
  }
  await checkFolder(vault.path, 'connect')
  await saveVaultPath(vault.path)

  return { ...vault, isOpen: true }
}

// Only off the list: DevVault never deletes a vault's folder
export const forgetVault = async (target: string): Promise<ListedVault> => {
  assertNotSetByHand()
  const vault = findVault(target, await listVaults())

  if (vault.isOpen) {
    throw new VaultError(
      'VAULT_OPEN',
      'That vault is open, so it stays in the list. Open another one first, then forget this one.',
    )
  }

  await forgetVaultPath(vault.path)
  return vault
}
