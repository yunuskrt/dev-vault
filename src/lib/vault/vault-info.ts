import 'server-only'

import { toShownPath } from '@/lib/filesystem/paths'
import { GitError, redactCredentials } from '@/lib/git/errors'
import { addressAfterRemoval, remoteAddress } from '@/lib/git/remote'
import { isRepositoryTop } from '@/lib/git/setup'
import { createGitService } from '@/lib/git/simple-git-service'
import { isVaultPathSetByHand, resolveVaultPath } from '@/lib/vault/config'
import { readSettings } from '@/lib/vault/settings'
import type { VaultInfo } from '@/types/setup'

// A broken settings file only hides the line about the saved vault
const readSavedFolder = async (): Promise<string | null> => {
  try {
    const { vaultPath } = await readSettings()
    return vaultPath ? toShownPath(vaultPath) : null
  } catch {
    return null
  }
}

const readGit = async (root: string): Promise<VaultInfo['git']> => {
  if (!(await isRepositoryTop(root))) return { kind: 'not-a-repository' }

  try {
    const address = await remoteAddress(root)
    if (!address) return { kind: 'no-remote' }

    const { behind } = await createGitService(root).status()
    const next = await addressAfterRemoval(root)
    return {
      kind: 'remote',
      address: redactCredentials(address),
      behind,
      next: next && redactCredentials(next),
    }
  } catch (error) {
    if (error instanceof GitError) {
      return { kind: 'unreadable', message: error.message }
    }
    throw error
  }
}

export const readVaultInfo = async (): Promise<VaultInfo> => {
  const root = await resolveVaultPath()
  const isEnv = isVaultPathSetByHand()

  const [git, savedFolder] = await Promise.all([
    readGit(root),
    isEnv ? readSavedFolder() : Promise.resolve(null),
  ])

  return {
    folder: toShownPath(root),
    source: isEnv ? 'env' : 'setup',
    savedFolder,
    git,
  }
}
