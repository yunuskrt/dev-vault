import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { readGitOperation } from '@/lib/git/repo-state'

// Real repositories, because which marker Git leaves is the question

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

// Some commands below are meant to stop on a conflict
const tryGit = (cwd: string, ...args: string[]): void => {
  try {
    git(cwd, ...args)
  } catch {
    // Expected: the command stops on the conflict
  }
}

const temp = async (label: string): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `devvault-${label}-`))
  temporaryDirs.push(dir)
  return dir
}

const write = async (
  root: string,
  file: string,
  body: string,
): Promise<void> => {
  await fs.writeFile(path.join(root, file), body, 'utf8')
}

// Both branches change the same file, so combining them stops
const makeDivergent = async (): Promise<string> => {
  const root = await temp('repo-state')

  git(root, 'init', '-b', 'main')
  git(root, 'config', 'user.name', 'Vault Tester')
  git(root, 'config', 'user.email', 'tester@example.com')

  await write(root, 'f.txt', 'base\n')
  git(root, 'add', '-A')
  git(root, 'commit', '-m', 'base')

  git(root, 'checkout', '-b', 'side')
  await write(root, 'f.txt', 'side\n')
  git(root, 'commit', '-am', 'side')

  git(root, 'checkout', 'main')
  await write(root, 'f.txt', 'main\n')
  git(root, 'commit', '-am', 'main')

  return root
}

afterEach(async () => {
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('readGitOperation', () => {
  it('reports nothing for a clean repository', async () => {
    const root = await makeDivergent()

    await expect(readGitOperation(root)).resolves.toBeNull()
  })

  it('reports nothing for a directory that is not a repository', async () => {
    const root = await temp('not-a-repo')

    await expect(readGitOperation(root)).resolves.toBeNull()
  })

  it('detects a rebase stopped on a conflict', async () => {
    const root = await makeDivergent()

    tryGit(root, 'rebase', 'side')

    await expect(readGitOperation(root)).resolves.toBe('rebase')
  })

  it('detects a rebase stopped under the apply backend', async () => {
    // Only the older backend and `git am` leave `rebase-apply/`
    const root = await makeDivergent()

    tryGit(root, 'rebase', '--apply', 'side')

    await expect(readGitOperation(root)).resolves.toBe('rebase')
  })

  it('detects a merge stopped on a conflict', async () => {
    const root = await makeDivergent()

    tryGit(root, 'merge', 'side')

    await expect(readGitOperation(root)).resolves.toBe('merge')
  })

  it('detects a cherry-pick stopped on a conflict', async () => {
    // DevVault never does this, but the user can in a terminal
    const root = await makeDivergent()

    tryGit(root, 'cherry-pick', 'side')

    await expect(readGitOperation(root)).resolves.toBe('cherry-pick')
  })

  it('clears after the rebase is aborted', async () => {
    const root = await makeDivergent()
    tryGit(root, 'rebase', 'side')

    git(root, 'rebase', '--abort')

    await expect(readGitOperation(root)).resolves.toBeNull()
  })

  it('clears after the rebase is completed', async () => {
    const root = await makeDivergent()
    tryGit(root, 'rebase', 'side')

    await write(root, 'f.txt', 'resolved\n')
    git(root, 'add', 'f.txt')
    tryGit(root, '-c', 'core.editor=true', 'rebase', '--continue')

    await expect(readGitOperation(root)).resolves.toBeNull()
  })

  it('reports nothing after a rebase that never stopped', async () => {
    // A marker left by a finished rebase would show "Rebase paused" forever
    const root = await temp('clean-rebase')
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
    await write(root, 'base.txt', 'base\n')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'base')

    git(root, 'checkout', '-b', 'feature')
    await write(root, 'feature.txt', 'f\n')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'feature')

    git(root, 'checkout', 'main')
    await write(root, 'main.txt', 'm\n')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'main')

    git(root, 'checkout', 'feature')
    // Different files, so this completes without stopping.
    git(root, 'rebase', 'main')

    await expect(readGitOperation(root)).resolves.toBeNull()
  })

  it('follows a .git pointer file to the real git directory', async () => {
    // In a worktree `.git` is a file that points to the real folder
    const root = await makeDivergent()
    const worktree = path.join(path.dirname(root), `${path.basename(root)}-wt`)
    temporaryDirs.push(worktree)

    git(root, 'worktree', 'add', '-b', 'wt', worktree, 'main')

    const pointer = await fs.stat(path.join(worktree, '.git'))
    expect(pointer.isFile()).toBe(true)

    await expect(readGitOperation(worktree)).resolves.toBeNull()

    tryGit(worktree, 'rebase', 'side')
    await expect(readGitOperation(worktree)).resolves.toBe('rebase')
  })
})
