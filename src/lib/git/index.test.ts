import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { loadGitStatus } from '@/lib/git'
import { messageFor } from '@/lib/git/errors'
import { resetGitCaches } from '@/lib/git/simple-git-service'

// `cache()` does nothing outside a request, so it can't be tested here

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeDir = async (prefix: string): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix))
  temporaryDirs.push(dir)
  return dir
}

const withVault = async <T>(
  root: string | undefined,
  run: () => Promise<T>,
) => {
  const previous = process.env.DEVVAULT_PATH
  if (root === undefined) delete process.env.DEVVAULT_PATH
  else process.env.DEVVAULT_PATH = root

  try {
    return await run()
  } finally {
    if (previous === undefined) delete process.env.DEVVAULT_PATH
    else process.env.DEVVAULT_PATH = previous
  }
}

beforeEach(() => {
  resetGitCaches()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('loadGitStatus — states the panel renders', () => {
  it('reports a vault that is not a repository', async () => {
    // The state of every freshly seeded vault: the seed script does not init.
    const root = await makeDir('devvault-plain-')

    const result = await withVault(root, loadGitStatus)

    expect(result).toEqual({
      ok: false,
      code: 'NOT_A_REPOSITORY',
      message: messageFor('NOT_A_REPOSITORY'),
    })
  })

  it('reports a repository with no identity configured', async () => {
    const root = await makeDir('devvault-noident-')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.email', '')
    git(root, 'config', 'user.name', '')

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('IDENTITY_UNSET')
    // The message has to name the fix, not only the problem
    expect(result.message).toContain('git config --global user.email')
  })

  it('checks for a repository before it checks for an identity', async () => {
    // A plain folder has no identity either, but needs `git init` first
    const root = await makeDir('devvault-order-')

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('NOT_A_REPOSITORY')
  })

  it('returns status and the last commit for a working repository', async () => {
    const root = await makeDir('devvault-ok-')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
    await fs.writeFile(path.join(root, 'a.md'), 'a', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'first')

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.status.branch).toBe('main')
    expect(result.status.isClean).toBe(true)
    expect(result.lastCommit?.message).toBe('first')
    expect(result.hasRemote).toBe(false)
    expect(result.operation).toBeNull()
  })

  it('reports a configured remote, which `tracking` alone cannot', async () => {
    // `status.tracking` is null here and also when there is no remote
    const root = await makeDir('devvault-remote-')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
    await fs.writeFile(path.join(root, 'a.md'), 'a', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'first')
    git(root, 'remote', 'add', 'origin', path.join(root, 'unused.git'))

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.status.tracking).toBeNull()
    expect(result.hasRemote).toBe(true)
  })

  it('surfaces a vault left suspended mid-rebase (§9.7)', async () => {
    const root = await makeDir('devvault-rebasing-')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
    await fs.writeFile(path.join(root, 'a.md'), 'base', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'base')
    git(root, 'checkout', '-b', 'side')
    await fs.writeFile(path.join(root, 'a.md'), 'side', 'utf8')
    git(root, 'commit', '-am', 'side')
    git(root, 'checkout', 'main')
    await fs.writeFile(path.join(root, 'a.md'), 'main', 'utf8')
    git(root, 'commit', '-am', 'main')
    try {
      git(root, 'rebase', 'side')
    } catch {
      // The merge stops on the conflict
    }

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.operation).toBe('rebase')
  })

  it('returns a null last commit for a repository with nothing committed', async () => {
    // `git log` fails in a repository without commits
    const root = await makeDir('devvault-empty-')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
    await fs.writeFile(path.join(root, 'a.md'), 'a', 'utf8')

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.lastCommit).toBeNull()
    expect(result.status.untracked).toEqual(['a.md'])
  })
})

describe('loadGitStatus — what it does and does not throw', () => {
  it('lets a missing vault propagate, since that is not a Git problem', async () => {
    // The layout catches this one and shows the setup screen
    await withVault(undefined, async () => {
      await expect(loadGitStatus()).rejects.toBeInstanceOf(VaultError)
    })
  })

  it('never leaks a repository path into a rendered message', async () => {
    // The browser shows these messages, so they must hold no paths
    const root = await makeDir('devvault-leak-')

    const result = await withVault(root, loadGitStatus)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).not.toContain(root)
    expect(result.message).not.toContain(os.tmpdir())
  })
})
