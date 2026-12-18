import 'server-only'

import {
  buildCommitMessage,
  type CommitSubject,
  type CommitVerb,
} from '@/lib/git/commit-message'
import { commitAll } from '@/lib/vault/mutations/commit'
import type { OpenVault } from '@/lib/vault/mutations/context'

// Long enough to turn a burst of edits into one commit
const AUTO_COMMIT_DEBOUNCE_MS = 5_000

type PendingAutoCommit = {
  timer: ReturnType<typeof setTimeout>
  messages: string[]
}

const pending = new Map<string, PendingAutoCommit>()

// Logs a failure: the change stays on disk, for the next commit
const commitBatch = (
  root: string,
  messages: readonly string[],
): Promise<void> =>
  commitAll(
    // A burst has no single subject, so it gets the general message
    messages.length === 1 ? messages[0] : undefined,
    root,
  ).then(
    () => undefined,
    (error: unknown) => {
      console.error(
        `[devvault] autoCommit failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    },
  )

// On the server, because a component would drop the timer on navigation
const scheduleAutoCommit = (root: string, message: string): void => {
  const existing = pending.get(root)
  if (existing) clearTimeout(existing.timer)

  const messages = [...(existing?.messages ?? []), message]

  const timer = setTimeout(() => {
    pending.delete(root)
    void commitBatch(root, messages)
  }, AUTO_COMMIT_DEBOUNCE_MS)

  // Or the timer keeps the process alive and `next build` hangs
  timer.unref?.()

  pending.set(root, { timer, messages })
}

// Does nothing unless the vault's config asks for automatic commits
export const scheduleCommitFor = (
  { root, autoCommit }: Pick<OpenVault, 'root' | 'autoCommit'>,
  verb: CommitVerb,
  subject: CommitSubject,
  title: string,
): void => {
  if (autoCommit) {
    scheduleAutoCommit(root, buildCommitMessage(verb, subject, title))
  }
}

// For tests
export const cancelPendingAutoCommits = (): void => {
  for (const { timer } of pending.values()) clearTimeout(timer)
  pending.clear()
}

// For a process about to end, which would drop the timers
export const flushPendingAutoCommits = async (): Promise<void> => {
  const batches = [...pending]
  cancelPendingAutoCommits()
  for (const [root, { messages }] of batches) await commitBatch(root, messages)
}
