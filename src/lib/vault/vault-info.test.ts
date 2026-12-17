import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toShownPath } from '@/lib/filesystem/paths'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { createVault } from '@/lib/vault/setup'
import { readVaultInfo } from '@/lib/vault/vault-info'

const IDENTITY =
  '[user]\n  name = Vault Tester\n  email = t@example.com\n[credential]\n  helper =\n'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const git = (cwd: string, ...args: string[]): void => {
  execFileSync('git', args, { cwd, stdio: 'ignore' })
}

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-vault-info-')),
  )
  // Empty, not left out: .env.local could name the real vault
  vi.stubEnv('DEVVAULT_PATH', '')
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  await fs.writeFile(at('gitconfig'), IDENTITY, 'utf8')
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('readVaultInfo', () => {
  it('shows the vault set up here, with no remote yet', async () => {
    await createVault(at('vault'))

    expect(await readVaultInfo()).toEqual({
      folder: toShownPath(at('vault')),
      source: 'setup',
      savedFolder: null,
      git: { kind: 'no-remote' },
    })
  })

  it('shows the remote without the login in its address', async () => {
    await createVault(at('vault'))
    git(
      at('vault'),
      'remote',
      'add',
      'origin',
      'https://someone:s3cret@git.example.com/vault.git',
    )

    expect((await readVaultInfo()).git).toEqual({
      kind: 'remote',
      address: 'https://***@git.example.com/vault.git',
      behind: 0,
      next: null,
    })
  })

  it('names the remote that is left after this one, without its login', async () => {
    await createVault(at('vault'))
    const add = (name: string, address: string): void =>
      git(at('vault'), 'remote', 'add', name, address)
    add('backup', 'https://someone:s3cret@git.example.com/backup.git')
    add('origin', 'https://git.example.com/vault.git')

    expect((await readVaultInfo()).git).toMatchObject({
      address: 'https://git.example.com/vault.git',
      next: 'https://***@git.example.com/backup.git',
    })
  })

  it('says where DEVVAULT_PATH wins, and what it wins over', async () => {
    await createVault(at('saved'))
    await fs.mkdir(at('by-hand/notes'), { recursive: true })
    vi.stubEnv('DEVVAULT_PATH', at('by-hand'))

    expect(await readVaultInfo()).toEqual({
      folder: toShownPath(at('by-hand')),
      source: 'env',
      savedFolder: toShownPath(at('saved')),
      git: { kind: 'not-a-repository' },
    })
  })

  it('has no saved vault to name when none was set up', async () => {
    await fs.mkdir(at('by-hand'), { recursive: true })
    vi.stubEnv('DEVVAULT_PATH', at('by-hand'))

    expect(await readVaultInfo()).toMatchObject({
      source: 'env',
      savedFolder: null,
    })
  })

  // `PATH` is `Path` on Windows, so emptying it there proves nothing
  it.skipIf(process.platform === 'win32')(
    'still reads the folder when Git cannot run',
    async () => {
      await createVault(at('vault'))
      resetGitCaches()
      vi.stubEnv('PATH', '')

      expect(await readVaultInfo()).toMatchObject({
        folder: at('vault'),
        git: {
          kind: 'unreadable',
          message: expect.stringMatching(/Git is not installed/),
        },
      })
    },
  )
})
