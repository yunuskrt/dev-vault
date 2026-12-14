import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Pins which Git read is used: git-vault-notes.md § Index lock

const calls = vi.hoisted(() => [] as string[])

vi.mock('@/lib/git/simple-git-service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/git/simple-git-service')>()

  return {
    ...actual,
    createGitService: (root: string) => {
      const service = actual.createGitService(root)

      return new Proxy(service, {
        get(target, property, receiver) {
          if (typeof property === 'string') calls.push(property)
          return Reflect.get(target, property, receiver)
        },
      })
    },
  }
})

const { createItem, updateItem } = await import('@/lib/vault/mutations')

const temporaryDirs: string[] = []
const originalVaultPath = process.env.DEVVAULT_PATH

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-guard-'))
  temporaryDirs.push(root)

  git(root, 'init', '-b', 'main')
  git(root, 'config', 'user.name', 'Vault Tester')
  git(root, 'config', 'user.email', 'tester@example.com')

  process.env.DEVVAULT_PATH = root
  return root
}

beforeEach(() => {
  calls.length = 0
})

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalVaultPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('the conflict guard reads the index without locking it', () => {
  it('asks conflictedPaths, never status, when creating', async () => {
    await makeVault()

    await createItem({ type: 'note', title: 'Docker networking', content: 'x' })

    expect(calls).toContain('conflictedPaths')
    // `status` takes no lock only while GIT_OPTIONAL_LOCKS=0 is set
    expect(calls).not.toContain('status')
  })

  it('asks conflictedPaths, never status, when updating', async () => {
    await makeVault()
    const created = await createItem({
      type: 'note',
      title: 'Docker networking',
      content: 'x',
    })

    calls.length = 0
    await updateItem(created.data.id, { description: 'edited' })

    expect(calls).toContain('conflictedPaths')
    expect(calls).not.toContain('status')
  })
})
