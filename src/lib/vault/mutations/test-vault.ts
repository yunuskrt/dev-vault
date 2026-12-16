import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach } from 'vitest'

import { resetGitCaches } from '@/lib/git/simple-git-service'
import {
  cancelPendingAutoCommits,
  type NewItemInput,
} from '@/lib/vault/mutations'

// For the tests in this folder: a throwaway vault for each one

const temporaryDirs: string[] = []

export const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

export const makeVault = async (
  options: { repo?: boolean } = {},
): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-mutate-'))
  temporaryDirs.push(root)

  if (options.repo !== false) {
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
  }

  process.env.DEVVAULT_PATH = root
  return root
}

export const commitEverything = (root: string, message = 'baseline'): void => {
  git(root, 'add', '-A')
  git(root, 'commit', '-m', message)
}

// `git log` fails without commits, so this returns an empty list then
export const subjects = (root: string): string[] => {
  try {
    return git(root, 'log', '--format=%s').trim().split('\n').filter(Boolean)
  } catch {
    return []
  }
}

export const note = (title: string): NewItemInput => ({
  type: 'note',
  title,
  content: 'Bridge networks are the default.',
  tags: ['docker'],
})

export const contents = async (
  root: string,
): Promise<Record<string, string>> => {
  const entries = await fs.readdir(root, {
    recursive: true,
    withFileTypes: true,
  })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => !file.includes(`${path.sep}.git${path.sep}`))

  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [file, await fs.readFile(file, 'utf8')]),
    ),
  )
}

// Only a file named by hand can look like a pattern to Git
export const renameByHand = (
  root: string,
  from: string,
  to: string,
): Promise<void> => fs.rename(path.join(root, from), path.join(root, to))

const originalVaultPath = process.env.DEVVAULT_PATH

// Once at the top of each test file
export const setUpVaults = (): void => {
  beforeEach(() => {
    resetGitCaches()
  })

  afterEach(async () => {
    cancelPendingAutoCommits()
    process.env.DEVVAULT_PATH = originalVaultPath

    await Promise.all(
      temporaryDirs
        .splice(0)
        .map((dir) => fs.rm(dir, { recursive: true, force: true })),
    )
  })
}
