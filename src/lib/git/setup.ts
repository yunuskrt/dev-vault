import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { toAbsolutePath } from '@/lib/filesystem/paths'
import { GitError, messageFor, toGitError } from '@/lib/git/errors'
import { assertIndexUnlocked, enqueueGitWrite } from '@/lib/git/queue'
import { gitFor, openGit } from '@/lib/git/simple-git-service'

// Time to answer an SSH question, and for a server that is slow to start
const CLONE_BLOCK_TIMEOUT_MS = 120_000

const fail = (code: 'ADDRESS_INVALID' | 'REMOTE_EXISTS' | 'REMOTE_NOT_EMPTY') =>
  new GitError(code, messageFor(code))

// Both forms can run a program: a Git option, and `ext::<command>`
const isUnsafeAddress = (address: string): boolean =>
  address.startsWith('-') || /^[a-z0-9+.-]+::/i.test(address)

export const toAddress = (typed: string): string => {
  const address = typed.trim()

  if (!address || isUnsafeAddress(address) || /\p{Cc}/u.test(address)) {
    throw fail('ADDRESS_INVALID')
  }

  // Git would look for `../vault.git` from another folder than the user
  return /^(~|\.{1,2})([/\\]|$)/.test(address)
    ? toAbsolutePath(address)
    : address
}

// A `.git` file is a worktree or a submodule
const isGitEntry = async (entry: string): Promise<boolean> => {
  const stats = await fs.stat(entry).catch(() => null)
  if (!stats?.isDirectory()) return stats !== null

  return fs.access(path.join(entry, 'HEAD')).then(
    () => true,
    () => false,
  )
}

// Looks on disk: Git says "not a repository" in the user's own language
export const findRepositoryTop = async (
  folder: string,
): Promise<string | null> => {
  let current = await fs.realpath(folder)

  while (!(await isGitEntry(path.join(current, '.git')))) {
    const parent = path.dirname(current)
    if (parent === current) return null
    current = parent
  }

  return current
}

export const isRepositoryTop = async (folder: string): Promise<boolean> =>
  (await findRepositoryTop(folder)) === (await fs.realpath(folder))

export const startRepository = async (root: string): Promise<void> => {
  try {
    await gitFor(root).raw(['init', '-b', 'main'])
  } catch (error) {
    throw toGitError(error)
  }
}

// Null on a detached HEAD. Also works before the first commit
export const currentBranch = async (root: string): Promise<string | null> => {
  try {
    const raw = await gitFor(root).raw([
      'symbolic-ref',
      '--quiet',
      '--short',
      'HEAD',
    ])
    return raw.trim() || null
  } catch (error) {
    throw toGitError(error)
  }
}

export const hasCommit = async (root: string): Promise<boolean> => {
  try {
    const head = await gitFor(root).raw([
      'rev-parse',
      '--verify',
      '--quiet',
      'HEAD',
    ])
    return head.trim() !== ''
  } catch (error) {
    throw toGitError(error)
  }
}

// Only these paths, also when the user has staged other files
export const commitPaths = (
  root: string,
  paths: string[],
  message: string,
): Promise<void> =>
  enqueueGitWrite(root, async () => {
    await assertIndexUnlocked(root)

    try {
      const git = gitFor(root)
      await git.add(paths)
      const { commit } = await git.commit(message, paths)
      // simple-git doesn't throw for this, for example when a hook refused
      if (!commit) throw new GitError('GIT_FAILED', messageFor('GIT_FAILED'))
    } catch (error) {
      throw toGitError(error)
    }
  })

// The remote can name a main branch that it doesn't have
const checkOutSomeBranch = async (root: string): Promise<void> => {
  if (await hasCommit(root)) return

  const git = gitFor(root)
  const raw = await git.raw([
    'for-each-ref',
    '--format=%(refname:strip=3)',
    'refs/remotes/origin',
  ])
  const branches = raw.split('\n').filter((name) => name && name !== 'HEAD')
  // An empty repository
  if (branches.length === 0) return

  const branch =
    ['main', 'master'].find((name) => branches.includes(name)) ?? branches[0]
  await git.raw(['checkout', '-b', branch, '--track', `origin/${branch}`])
}

// `from` is a folder that exists, as `target` may not
export const cloneRepository = async (
  address: string,
  target: string,
  from: string,
): Promise<void> => {
  try {
    await openGit(from, CLONE_BLOCK_TIMEOUT_MS).raw([
      'clone',
      // Or Git is silent in a pipe, and a big clone looks stuck
      '--progress',
      '--origin',
      'origin',
      '--',
      address,
      target,
    ])
    await checkOutSomeBranch(target)
  } catch (error) {
    throw toGitError(error)
  }
}

// `origin`, or the only one there is; null without a remote
export const remoteAddress = async (root: string): Promise<string | null> => {
  try {
    const remotes = await gitFor(root).getRemotes(true)
    const remote =
      remotes.find(({ name }) => name === 'origin') ?? remotes[0] ?? null
    return remote ? remote.refs.fetch || remote.refs.push || null : null
  } catch (error) {
    throw toGitError(error)
  }
}

export const addOrigin = async (
  root: string,
  address: string,
): Promise<void> => {
  const git = gitFor(root)

  try {
    const remotes = await git.getRemotes(false)
    if (remotes.some(({ name }) => name === 'origin')) {
      const { value } = await git.getConfig('remote.origin.url')
      // The same command again, for example in a script
      if (value === address) return
      throw fail('REMOTE_EXISTS')
    }

    // Asks the server, so it also shows that the login works
    const refs = await openGit(root, CLONE_BLOCK_TIMEOUT_MS).raw([
      'ls-remote',
      '--',
      address,
    ])
    if (refs.trim()) throw fail('REMOTE_NOT_EMPTY')

    await git.raw(['remote', 'add', '--', 'origin', address])
  } catch (error) {
    throw toGitError(error)
  }
}
