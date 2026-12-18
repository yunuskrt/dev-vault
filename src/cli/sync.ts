import { UsageError } from '@/cli/init'
import type { Output } from '@/cli/output'
import { vaultLine } from '@/cli/vault-line'
import { VaultError } from '@/lib/errors'
import { pluralize } from '@/lib/format'
import { abortCommand } from '@/lib/git-panel'
import { GitError } from '@/lib/git/errors'
import { readGitOperation } from '@/lib/git/repo-state'
import { createGitService } from '@/lib/git/simple-git-service'
import type { SyncOutcome } from '@/lib/git/types'
import { resolveVaultPath } from '@/lib/vault/config'
import { commitAll } from '@/lib/vault/mutations/commit'

export type SyncOptions = { message?: string }

export type SyncTools = { output: Output }

// Returns the exit code: 1 when nothing could be synced
const report = (outcome: SyncOutcome, output: Output): number => {
  switch (outcome.kind) {
    case 'up-to-date':
      output.success('Already up to date.')
      return 0
    case 'pulled':
      output.success(`Pulled ${pluralize(outcome.commits, 'commit')}.`)
      return 0
    case 'pushed':
      output.success(`Pushed ${pluralize(outcome.commits, 'commit')}.`)
      return 0
    case 'synced':
      output.success(
        `Pulled ${pluralize(outcome.pulled, 'commit')} and pushed ${pluralize(outcome.pushed, 'commit')}.`,
      )
      return 0
    case 'conflict':
      output.error(
        `Sync stopped: ${pluralize(outcome.paths.length, 'file')} changed on both sides.`,
      )
      for (const path of outcome.paths) output.info(`  ${path}`)
      output.info(
        'Resolve them in DevVault or with Git, then run `devvault sync` again.',
      )
      return 1
    case 'no-remote':
      output.error(
        'This vault has no remote, so nothing was synced. Add one in DevVault under Settings, or with `git remote add origin <address>` in the vault.',
      )
      return 1
  }
}

// As the Commit button commits; nothing to commit is fine
const commitChanges = async (
  root: string,
  message: string | undefined,
  output: Output,
): Promise<void> => {
  try {
    // The vault named above, even if another is opened meanwhile
    const { files } = await commitAll(message, root)
    output.success(`Committed ${pluralize(files, 'file')}.`)
  } catch (error) {
    if (error instanceof GitError && error.code === 'NOTHING_TO_COMMIT') return
    throw error
  }
}

// The app shows its setup screen here; the terminal names the command
const findVault = async (): Promise<string> => {
  try {
    return await resolveVaultPath()
  } catch (error) {
    if (error instanceof VaultError && error.code === 'VAULT_PATH_UNSET') {
      throw new UsageError(
        'No vault is set up yet. Run `devvault init` to create or connect one, then run this again.',
      )
    }
    throw error
  }
}

export const sync = async (
  options: SyncOptions,
  { output }: SyncTools,
): Promise<number> => {
  if (options.message?.trim() === '') {
    throw new UsageError(
      'The commit message is empty. Leave out -m for the usual one.',
    )
  }

  const root = await findVault()
  output.info(vaultLine(root))

  // A commit now would land in the middle of the paused rebase or merge
  const operation = await readGitOperation(root)
  if (operation) {
    throw new GitError(
      'OPERATION_IN_PROGRESS',
      `Your vault is in the middle of a ${operation}. Resolve it in DevVault, or run \`${abortCommand(operation)}\` in the vault, then run \`devvault sync\` again.`,
    )
  }

  await commitChanges(root, options.message, output)
  return report(await createGitService(root).sync(), output)
}
