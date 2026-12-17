import 'server-only'

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { SimpleGit } from 'simple-git'

import { connectionConfig } from '@/lib/git/connection-config'
import { GitError, messageFor, toGitError } from '@/lib/git/errors'
import { enqueueGitWrite } from '@/lib/git/queue'
import {
  followBranch,
  remoteAfterRemoval,
  remoteInUse,
} from '@/lib/git/remote-in-use'
import { readGitOperation } from '@/lib/git/repo-state'
import { hasCommit } from '@/lib/git/setup'
import {
  gitFor,
  openGit,
  SLOW_BLOCK_TIMEOUT_MS,
} from '@/lib/git/simple-git-service'

const addressOf = async (
  root: string,
  choose: (git: SimpleGit) => Promise<string | null>,
): Promise<string | null> => {
  try {
    const git = gitFor(root)
    const name = await choose(git)
    const remote = (await git.getRemotes(true)).find(
      (each) => each.name === name,
    )
    return remote ? remote.refs.fetch || remote.refs.push || null : null
  } catch (error) {
    throw toGitError(error)
  }
}

// The address that Sync uses; null without a remote
export const remoteAddress = (root: string): Promise<string | null> =>
  addressOf(root, remoteInUse)

// The one that Sync would use next; null if there is no other
export const addressAfterRemoval = (root: string): Promise<string | null> =>
  addressOf(root, remoteAfterRemoval)

const toLines = (output: string): string[] => output.split('\n').filter(Boolean)

// In a shallow clone, the oldest commits that it has
const firstCommits = async (root: string): Promise<string[]> =>
  toLines(await gitFor(root).raw(['rev-list', '--max-parents=0', 'HEAD']))

// In a folder of its own, so another project never gets into the vault
const commitsAt = async (
  root: string,
  address: string,
): Promise<Set<string>> => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-remote-'))

  try {
    const git = openGit(folder, SLOW_BLOCK_TIMEOUT_MS)
    // Not bare: `safe.bareRepository` can forbid that
    await git.raw(['init'])
    await fs.appendFile(
      path.join(folder, '.git', 'config'),
      await connectionConfig(gitFor(root)),
    )
    await git.raw([
      'fetch',
      '--progress',
      '--no-tags',
      '--no-recurse-submodules',
      // Commits without files, where the server can do that
      '--filter=tree:0',
      '--',
      address,
      'refs/heads/*:refs/devvault/*',
    ])
    return new Set(toLines(await git.raw(['rev-list', '--all'])))
  } finally {
    await fs.rm(folder, { recursive: true, force: true, maxRetries: 3 })
  }
}

// Asks the server, so it also shows that the login works
const assertEmptyOrSame = async (
  root: string,
  address: string,
): Promise<void> => {
  const refs = await openGit(root, SLOW_BLOCK_TIMEOUT_MS).raw([
    'ls-remote',
    '--',
    address,
  ])
  if (!refs.trim()) return

  if (await hasCommit(root)) {
    const ours = await firstCommits(root)
    const theirs = await commitsAt(root, address)
    if (ours.some((commit) => theirs.has(commit))) return
  }

  throw new GitError('REMOTE_NOT_EMPTY', messageFor('REMOTE_NOT_EMPTY'))
}

// Git itself changes a remote also in the middle of a rebase
const changeRemotes = <T>(root: string, task: () => Promise<T>): Promise<T> =>
  enqueueGitWrite(root, async () => {
    if (await readGitOperation(root)) {
      throw new GitError(
        'OPERATION_IN_PROGRESS',
        messageFor('OPERATION_IN_PROGRESS'),
      )
    }

    try {
      return await task()
    } catch (error) {
      throw toGitError(error)
    }
  })

// So the sidebar compares with the new repository, not the old one
const compareWith = async (root: string, remote: string): Promise<void> => {
  const git = gitFor(root)
  const refs = await git.raw([
    'for-each-ref',
    '--format=%(refname)',
    `refs/remotes/${remote}/`,
  ])
  for (const ref of toLines(refs)) {
    await git.raw(['update-ref', '--no-deref', '-d', ref])
  }

  try {
    await openGit(root, SLOW_BLOCK_TIMEOUT_MS).raw([
      'fetch',
      '--progress',
      '--prune',
      remote,
    ])
    await followBranch(git, remote)
  } catch {
    // The address is right by now; Sync fetches again and says what failed
  }
}

export const addOrigin = async (
  root: string,
  address: string,
): Promise<void> => {
  const git = gitFor(root)

  const isThere = async (): Promise<boolean> => {
    const remotes = await git.getRemotes(false)
    if (!remotes.some(({ name }) => name === 'origin')) return false

    const { value } = await git.getConfig('remote.origin.url')
    // The same command again, for example in a script
    if (value === address) return true
    throw new GitError('REMOTE_EXISTS', messageFor('REMOTE_EXISTS'))
  }

  try {
    if (await isThere()) return
    await assertEmptyOrSame(root, address)
  } catch (error) {
    throw toGitError(error)
  }

  await changeRemotes(root, async () => {
    if (await isThere()) return
    await git.raw(['remote', 'add', '--', 'origin', address])
    await compareWith(root, 'origin')
  })
}

export const changeRemoteAddress = async (
  root: string,
  address: string,
): Promise<void> => {
  // Before the queue, or a slow server would hold up a commit
  try {
    await assertEmptyOrSame(root, address)
  } catch (error) {
    throw toGitError(error)
  }

  await changeRemotes(root, async () => {
    const git = gitFor(root)
    const remote = await remoteInUse(git)
    if (!remote) {
      throw new GitError(
        'GIT_FAILED',
        'This vault has no remote any more. Reload the page, then add one.',
      )
    }

    // First, or pushes would go on to the old repository
    await git.raw(['config', '--unset-all', `remote.${remote}.pushurl`])
    await git.raw(['config', '--replace-all', `remote.${remote}.url`, address])
    await compareWith(root, remote)
  })
}

// Keeps every commit, branch and edit. Without a remote there is no work
export const removeRemoteInUse = (root: string): Promise<void> =>
  changeRemotes(root, async () => {
    const git = gitFor(root)
    const remote = await remoteInUse(git)
    if (remote) await git.raw(['remote', 'remove', remote])
  })
