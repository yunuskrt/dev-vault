import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { GitError } from '@/lib/git/errors'

// Git fails instead of waiting for its lock, so writes run one by one

const tails = new Map<string, Promise<unknown>>()

// Runs after every earlier task. A failure goes only to its own caller
export const enqueueGitWrite = <T>(
  root: string,
  task: () => Promise<T>,
): Promise<T> => {
  const previous = tails.get(root) ?? Promise.resolve()
  const next = previous.then(task, task)

  tails.set(
    root,
    next.catch(() => undefined),
  )

  return next
}

// For tests
export const resetGitQueue = (): void => {
  tails.clear()
}

// A live Git command holds the lock for milliseconds
const STALE_LOCK_MS = 30_000

// The queue keeps our own writes apart, so this lock is someone else's
export const assertIndexUnlocked = async (root: string): Promise<void> => {
  const lock = path.join(root, '.git', 'index.lock')

  let age: number
  try {
    const stats = await fs.stat(lock)
    age = Date.now() - stats.mtimeMs
  } catch {
    // No lock, or not a repository. Both are fine
    return
  }

  throw new GitError(
    'INDEX_LOCKED',
    age > STALE_LOCK_MS
      ? 'Another Git operation is in progress. If nothing else is running, delete `.git/index.lock` in your vault.'
      : 'Another Git operation is in progress. Try again in a moment.',
  )
}
