import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { GitError } from '@/lib/git/errors'
import { createTaskQueue } from '@/lib/task-queue'

// Git fails instead of waiting for its lock, so writes run one by one

const queue = createTaskQueue('git')

export const enqueueGitWrite = queue.enqueue

// For tests
export const resetGitQueue = queue.clear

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
