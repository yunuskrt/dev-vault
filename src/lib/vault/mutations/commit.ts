import 'server-only'

import { buildBatchCommitMessage } from '@/lib/git/commit-message'
import { GitError } from '@/lib/git/errors'
import { isVaultManagedPath } from '@/lib/vault/layout'
import { openVault } from '@/lib/vault/mutations/context'
import { vaultFileExists } from '@/lib/vault/writer'

// Only DevVault's paths: the repository may hold the user's other files
export const commitAll = async (
  message?: string,
  // For a commit that waited: another vault may be open by now
  root?: string,
): Promise<{ hash: string; files: number }> => {
  const vault = await openVault(root)
  const { git } = vault

  if (!git) {
    throw new GitError(
      'NOT_A_REPOSITORY',
      'This vault is not a Git repository yet. Run `git init` inside it to start versioning your items.',
    )
  }

  const status = await git.status()

  const paths = [
    ...new Set([
      ...status.staged,
      ...status.modified,
      ...status.created,
      ...status.deleted,
      ...status.untracked,
      // A rename is in none of the lists above. `git mv` recorded the old path
      ...status.renamed.map((rename) => rename.to),
    ]),
  ].filter(isVaultManagedPath)

  if (paths.length === 0) {
    throw new GitError(
      'NOTHING_TO_COMMIT',
      'There is nothing to commit — the vault has no uncommitted changes.',
    )
  }

  // `git add` fails on these: git-vault-notes.md § Staging and renames
  const alreadyStaged = new Set(status.staged)
  const toStage: string[] = []

  for (const path of paths) {
    if (alreadyStaged.has(path) && !(await vaultFileExists(vault.root, path)))
      continue
    toStage.push(path)
  }

  await git.stage(toStage)
  const { hash } = await git.commit(
    message ?? buildBatchCommitMessage(paths.length),
  )

  // Everything committed, which is the number the sidebar showed
  return { hash, files: paths.length }
}
