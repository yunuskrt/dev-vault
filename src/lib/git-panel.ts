// Why each state: context/docs/git-vault-notes.md § Sidebar states

import { formatRelativeTime, pluralize } from '@/lib/format'
import type {
  GitErrorCode,
  GitOperation,
  GitStatus,
  GitStatusResult,
} from '@/lib/git/types'
import { isVaultManagedPath } from '@/lib/vault/layout'
import type { GitPanelState } from '@/types/dashboard'

// Must count exactly what `commitAll` commits. A Set, as the lists overlap
const changedFileCount = (status: GitStatus): number =>
  new Set(
    [
      ...status.staged,
      ...status.modified,
      ...status.created,
      ...status.deleted,
      ...status.untracked,
      ...status.renamed.map((rename) => rename.to),
    ].filter(isVaultManagedPath),
  ).size

// Typed by code, so a new error can't be added without a label
const FAILURE_SUMMARY: Record<GitErrorCode, string> = {
  GIT_NOT_INSTALLED: 'Git missing',
  NOT_A_REPOSITORY: 'No repository',
  IDENTITY_UNSET: 'Setup needed',
  INDEX_LOCKED: 'Git busy',
  TIMEOUT: 'Git timed out',
  AUTH_FAILED: 'Auth failed',
  REMOTE_UNREACHABLE: 'Remote unreachable',
  OPERATION_IN_PROGRESS: 'Rebase paused',
  // `status` and `log` never give these six, but the type needs a label
  UNTRACKED_PATH: 'Untracked',
  NOTHING_TO_COMMIT: 'Nothing to commit',
  NOT_IN_CONFLICT: 'Not in conflict',
  ADDRESS_INVALID: 'Wrong address',
  REMOTE_EXISTS: 'Remote exists',
  REMOTE_NOT_EMPTY: 'Remote not empty',
  GIT_FAILED: 'Git error',
}

export const abortCommand = (operation: GitOperation): string =>
  `git ${operation} --abort`

const OPERATION_LABEL: Record<GitOperation, string> = {
  rebase: 'Rebase',
  merge: 'Merge',
  'cherry-pick': 'Cherry-pick',
  revert: 'Revert',
}

export const toGitPanelState = (
  result: GitStatusResult,
  now: number = Date.now(),
): GitPanelState => {
  if (!result.ok) {
    return {
      // Normal for a seeded vault, so it isn't shown as an error
      icon: result.code === 'NOT_A_REPOSITORY' ? 'no-repo' : 'error',
      tone: result.code === 'GIT_NOT_INSTALLED' ? 'danger' : 'warn',
      branch: null,
      summary: FAILURE_SUMMARY[result.code],
      detail: null,
      description: result.message,
      canSync: false,
    }
  }

  const { status, lastCommit, operation } = result
  // During a rebase Git reports the branch as "HEAD"
  const branch =
    status.branch && status.branch !== 'HEAD' ? status.branch : 'detached HEAD'
  const tracking = status.tracking ?? 'the remote'
  const detail = lastCommit
    ? `Last commit ${formatRelativeTime(lastCommit.date, now)}`
    : 'No commits yet'

  // A branch that was never pushed has no upstream, but Sync can push it
  const canSync =
    operation === null && (status.tracking !== null || result.hasRemote)

  const base = { branch, detail, canSync } as const

  // Several can be true at once, so the order decides. Most urgent first

  // Before conflicts: nothing can be committed until this ends
  if (operation !== null) {
    const conflicts = status.conflicted.length
    const abort = abortCommand(operation)

    return {
      ...base,
      icon: 'paused',
      tone: 'danger',
      summary: `${OPERATION_LABEL[operation]} paused`,
      // No branch name: during a rebase it would be one the user doesn't know
      description: conflicts
        ? `${OPERATION_LABEL[operation]} paused with ${pluralize(conflicts, 'file')} in conflict. Resolve ${conflicts === 1 ? 'it' : 'them'}, or run \`${abort}\` in your vault to undo it.`
        : `${OPERATION_LABEL[operation]} paused. Finish it, or run \`${abort}\` in your vault to undo it.`,
    }
  }

  if (status.conflicted.length > 0) {
    const count = status.conflicted.length
    return {
      ...base,
      icon: 'conflict',
      tone: 'danger',
      summary: pluralize(count, 'conflict'),
      description: `${pluralize(count, 'file')} in conflict on ${branch}. Resolve before committing.`,
    }
  }

  // Not `isClean`, which also counts files that DevVault doesn't manage
  const count = changedFileCount(status)

  if (count > 0) {
    return {
      ...base,
      icon: 'uncommitted',
      tone: 'warn',
      summary: `${count} uncommitted`,
      description: `${pluralize(count, 'file')} changed on ${branch} and not yet committed.`,
    }
  }

  if (status.ahead > 0 && status.behind > 0) {
    return {
      ...base,
      icon: 'diverged',
      tone: 'warn',
      summary: `${status.ahead}↑ ${status.behind}↓`,
      description: `Branch ${branch} is ${status.ahead} ahead and ${status.behind} behind ${tracking}.`,
    }
  }

  if (status.ahead > 0) {
    return {
      ...base,
      icon: 'ahead',
      tone: 'info',
      summary: `${status.ahead} to push`,
      description: `${pluralize(status.ahead, 'commit')} on ${branch} not yet pushed to ${tracking}.`,
    }
  }

  if (status.behind > 0) {
    return {
      ...base,
      icon: 'behind',
      tone: 'info',
      summary: `${status.behind} to pull`,
      description: `${pluralize(status.behind, 'commit')} on ${tracking} not yet pulled into ${branch}.`,
    }
  }

  if (status.tracking === null) {
    // "No remote" needs setup, "never pushed" needs one click
    return result.hasRemote
      ? {
          ...base,
          icon: 'ahead',
          tone: 'info',
          summary: 'Not pushed',
          description: `Branch ${branch} has never been pushed. Sync to publish it to the remote.`,
        }
      : {
          ...base,
          icon: 'local-only',
          tone: 'info',
          summary: 'Local only',
          description: `Branch ${branch} has no remote. Commits stay on this machine.`,
        }
  }

  return {
    ...base,
    icon: 'synced',
    tone: 'ok',
    summary: 'Synced',
    description: `Branch ${branch} is up to date with ${tracking}.`,
  }
}
