import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import type { GitOperation } from '@/lib/git/types'

// In a worktree or submodule `.git` is a file that points to the folder
const resolveGitDir = async (root: string): Promise<string> => {
  const dotGit = path.join(root, '.git')
  const stats = await fs.stat(dotGit)

  if (stats.isDirectory()) return dotGit

  const pointer = await fs.readFile(dotGit, 'utf8')
  const match = /^gitdir:\s*(.+)$/m.exec(pointer)
  if (!match) throw new Error('unrecognised .git pointer file')

  const target = match[1].trim()
  return path.isAbsolute(target) ? target : path.resolve(root, target)
}

const exists = (target: string): Promise<boolean> =>
  fs.access(target).then(
    () => true,
    () => false,
  )

export const readGitOperation = async (
  root: string,
): Promise<GitOperation | null> => {
  let gitDir: string

  try {
    gitDir = await resolveGitDir(root)
  } catch {
    // Not a repository, so nothing is in progress
    return null
  }

  // Not REBASE_HEAD: see git-vault-notes.md § Operation in progress
  const [rebaseMerge, rebaseApply, merge, cherryPick, revert] =
    await Promise.all([
      // `rebase-apply/` is left by the older rebase backend and by `git am`
      exists(path.join(gitDir, 'rebase-merge')),
      exists(path.join(gitDir, 'rebase-apply')),
      exists(path.join(gitDir, 'MERGE_HEAD')),
      exists(path.join(gitDir, 'CHERRY_PICK_HEAD')),
      exists(path.join(gitDir, 'REVERT_HEAD')),
    ])

  if (rebaseMerge || rebaseApply) return 'rebase'
  if (merge) return 'merge'
  if (cherryPick) return 'cherry-pick'
  if (revert) return 'revert'

  return null
}
