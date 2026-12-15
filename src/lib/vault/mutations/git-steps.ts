import 'server-only'

import { VaultError } from '@/lib/errors'
import { describeForLog, GitError } from '@/lib/git/errors'
import type { GitService } from '@/lib/git/types'
import { deleteFiles, moveFile } from '@/lib/vault/writer'

// Content is written before Git stages it, so a Git error can't lose it

// Why "missing" can be wrong: git-vault-notes.md § Unreadable files
export const describeMissing = async (
  git: GitService | null,
  id: string,
  noun: 'item' | 'collection',
): Promise<VaultError> => {
  const conflicted = git ? await git.conflictedPaths() : []

  const match = conflicted.find(
    (path) => path === `${id}.md` || path.endsWith(`/${id}.md`),
  )

  if (match) {
    return new VaultError(
      'PATH_CONFLICTED',
      `\`${match}\` is part of a merge conflict and cannot be saved until it is resolved. Open the conflicts panel in the sidebar to choose which version to keep.`,
    )
  }

  if (conflicted.length > 0) {
    return new VaultError(
      'PATH_CONFLICTED',
      `That ${noun} could not be read, and your vault has unresolved merge conflicts. Resolve them from the conflicts panel in the sidebar and try again.`,
    )
  }

  return new VaultError(
    noun === 'item' ? 'ITEM_NOT_FOUND' : 'COLLECTION_NOT_FOUND',
    `That ${noun} no longer exists.`,
  )
}

// Saving over a conflicted file would delete the other computer's version
export const assertWritable = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git || paths.length === 0) return

  const conflicted = await git.conflictedPaths()
  if (conflicted.length === 0) return

  const blocked = paths.filter((path) => conflicted.includes(path))
  if (blocked.length === 0) return

  throw new VaultError(
    'PATH_CONFLICTED',
    // A path inside the vault, so it is safe to show
    `\`${blocked[0]}\` is part of a merge conflict and cannot be saved until it is resolved. Open the conflicts panel in the sidebar to choose which version to keep.`,
  )
}

export const stage = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git || paths.length === 0) return

  try {
    await git.stage(paths)
  } catch (error) {
    // The files are already saved, and Commit stages them again
    console.error(`[devvault] staging failed: ${describeForLog(error)}`)
  }
}

// Throws on every Git error except `UNTRACKED_PATH`
export const removePaths = async (
  root: string,
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (paths.length === 0) return

  if (!git) {
    await deleteFiles(root, paths)
    return
  }

  // One at a time: `git rm` refuses the whole list for one untracked path
  for (const path of paths) {
    try {
      await git.remove([path])
    } catch (error) {
      if (!(error instanceof GitError && error.code === 'UNTRACKED_PATH')) {
        throw error
      }
      await deleteFiles(root, [path])
    }
  }
}

// `git mv` keeps the item's history when its title changes
export const movePath = async (
  root: string,
  git: GitService | null,
  from: string,
  to: string,
): Promise<void> => {
  if (git) {
    try {
      await git.move(from, to)
      return
    } catch (error) {
      if (!(error instanceof GitError && error.code === 'UNTRACKED_PATH')) {
        throw error
      }
    }
  }

  await moveFile(root, from, to)
}

export const assertNotIgnored = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git) return

  let ignored: string[]
  try {
    ignored = await git.ignoredPaths(paths)
  } catch (error) {
    // As with staging, a save doesn't fail because of Git
    console.error(
      `[devvault] could not check the ignore rules: ${describeForLog(error)}`,
    )
    return
  }

  if (ignored.length === 0) return

  throw new VaultError(
    'ASSET_IGNORED',
    `Git ignores \`${ignored[0]}\`, so it would never be committed. Rename the file or change your ignore rules.`,
  )
}
