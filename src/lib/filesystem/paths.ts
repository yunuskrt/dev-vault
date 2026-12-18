import 'server-only'

import os from 'node:os'
import path from 'node:path'

import { VaultError } from '@/lib/errors'

// For a path typed by the user: only a shell expands `~`
export const toAbsolutePath = (typed: string): string =>
  path.resolve(
    /^~($|[/\\])/.test(typed) ? path.join(os.homedir(), typed.slice(1)) : typed,
  )

// The other way, so a path in the home folder reads as the user typed it
export const toShownPath = (absolute: string): string => {
  const home = os.homedir()
  if (absolute === home) return '~'
  return absolute.startsWith(home + path.sep)
    ? `~${path.sep}${absolute.slice(home.length + 1)}`
    : absolute
}

// Windows ignores letter case, so `C:\A` and `c:\a` are one folder
export const isSamePath = (
  one: string,
  other: string,
  platform: NodeJS.Platform = process.platform,
): boolean =>
  platform === 'win32'
    ? one.toLowerCase() === other.toLowerCase()
    : one === other

// The first spelling of each folder, in order
export const uniquePaths = (
  paths: readonly string[],
  platform: NodeJS.Platform = process.platform,
): string[] =>
  paths.filter(
    (one, index) =>
      paths.findIndex((other) => isSamePath(one, other, platform)) === index,
  )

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
