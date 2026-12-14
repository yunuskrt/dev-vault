import 'server-only'

import path from 'node:path'

import { VaultError } from '@/lib/errors'

// Security: every vault path goes through here, or `../` could leave it
export const resolveInVault = (root: string, relative: string): string => {
  const absoluteRoot = path.resolve(root)
  const full = path.resolve(absoluteRoot, relative)

  if (full !== absoluteRoot && !full.startsWith(absoluteRoot + path.sep)) {
    throw new VaultError(
      'PATH_ESCAPE',
      `"${relative}" resolves outside the vault and was refused.`,
    )
  }

  return full
}

// Always `/`, so a path reads the same on every system
export const toVaultRelative = (root: string, absolute: string): string =>
  path.relative(path.resolve(root), absolute).split(path.sep).join('/')
