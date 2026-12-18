import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { toShownPath } from '@/lib/filesystem/paths'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { listedPaths, readSettings } from '@/lib/vault/settings'
import { createVault } from '@/lib/vault/setup'
import {
  forgetVault,
  listShownVaults,
  listVaults,
  readOpenVault,
  switchVault,
} from '@/lib/vault/vault-list'

const IDENTITY = '[user]\n  name = Vault Tester\n  email = t@example.com\n'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const failureOf = async (run: Promise<unknown>): Promise<VaultError> => {
  const error = await run.then(
    () => null,
    (e: unknown) => e,
  )
  if (error instanceof VaultError) return error
  throw new Error(`Not a VaultError: ${String(error)}`)
}

const openPath = async (): Promise<string | undefined> =>
  (await readSettings()).vaultPath

const listed = async (): Promise<string[]> => listedPaths(await readSettings())

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-vaults-')),
  )
  await fs.writeFile(at('gitconfig'), IDENTITY, 'utf8')
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  vi.stubEnv('DEVVAULT_PATH', '')
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('listVaults', () => {
  it('lists every vault set up here, with the open one marked', async () => {
    await createVault(at('work'))
    await createVault(at('home-notes'))

    expect(await listVaults()).toEqual([
      { path: at('work'), name: 'work', isOpen: false, state: 'ready' },
      {
        path: at('home-notes'),
        name: 'home-notes',
        isOpen: true,
        state: 'ready',
      },
    ])
  })

  it("takes the name from the vault's config", async () => {
    await createVault(at('work'))
    const config = at('work', '.devvault', 'config.json')
    const parsed = JSON.parse(await fs.readFile(config, 'utf8')) as object
    await fs.writeFile(config, JSON.stringify({ ...parsed, name: 'Job' }))

    expect((await listVaults())[0].name).toBe('Job')
  })

  it('says which vault is missing and which is no vault any more', async () => {
    await createVault(at('gone'))
    await createVault(at('emptied'))
    await createVault(at('open'))
    await fs.rm(at('gone'), { recursive: true })
    await fs.rm(at('emptied', '.devvault'), { recursive: true })

    const states = (await listVaults()).map(({ name, state }) => [name, state])
    expect(states).toEqual([
      ['gone', 'missing'],
      ['emptied', 'not-a-vault'],
      ['open', 'ready'],
    ])
  })
})

describe('listShownVaults and readOpenVault', () => {
  it('shows folders as the browser may see them', async () => {
    await createVault(at('work'))

    expect(await listShownVaults()).toEqual([
      {
        path: toShownPath(at('work')),
        name: 'work',
        isOpen: true,
        state: 'ready',
      },
    ])
  })

  it('gives the open vault a key that changes with it, not its path', async () => {
    await createVault(at('work'))
    const work = await readOpenVault()
    await createVault(at('play'))
    const play = await readOpenVault()

    expect(work.name).toBe('work')
    expect(play.name).toBe('play')
    expect(play.key).not.toBe(work.key)
    expect(work.key).toMatch(/^[0-9a-f]{16}$/)

    await switchVault('work')
    expect(await readOpenVault()).toEqual(work)
  })

  it('marks the vault DEVVAULT_PATH names as open, not the saved one', async () => {
    await createVault(at('work'))
    await createVault(at('play'))
    vi.stubEnv('DEVVAULT_PATH', at('work'))

    const open = (await listShownVaults()).filter(({ isOpen }) => isOpen)
    expect(open.map(({ name }) => name)).toEqual(['work'])
    expect((await listVaults()).find(({ isOpen }) => isOpen)?.name).toBe('play')
  })

  it('names a vault from DEVVAULT_PATH, which is not in the list', async () => {
    await createVault(at('listed'))
    await createVault(at('by-hand'))
    vi.stubEnv('DEVVAULT_PATH', at('by-hand'))

    expect((await readOpenVault()).name).toBe('by-hand')
  })
})

describe('switchVault', () => {
  it('opens a vault by name, and keeps the other one listed', async () => {
    await createVault(at('work'))
    await createVault(at('play'))

    const opened = await switchVault('work')

    expect(opened).toMatchObject({ path: at('work'), isOpen: true })
    expect(await openPath()).toBe(at('work'))
    expect(await listed()).toEqual([at('work'), at('play')])
  })

  it('opens a vault by its folder, and finds a name in any case', async () => {
    await createVault(at('work'))
    await createVault(at('play'))

    await switchVault(at('work'))
    expect(await openPath()).toBe(at('work'))

    await switchVault('PLAY')
    expect(await openPath()).toBe(at('play'))
  })

  it('changes nothing for the vault that is open', async () => {
    await createVault(at('work'))
    const before = await fs.readFile(at('home', 'settings.json'), 'utf8')

    await switchVault('work')
    expect(await fs.readFile(at('home', 'settings.json'), 'utf8')).toBe(before)
  })

  it('refuses a vault whose folder is missing', async () => {
    await createVault(at('gone'))
    await createVault(at('open'))
    await fs.rm(at('gone'), { recursive: true })

    const error = await failureOf(switchVault('gone'))
    expect(error.code).toBe('FOLDER_REFUSED')
    expect(error.message).toMatch(/folder is missing/)
    expect(await openPath()).toBe(at('open'))
  })

  it('refuses a folder that is no vault any more', async () => {
    await createVault(at('emptied'))
    await createVault(at('open'))
    await fs.rm(at('emptied', '.devvault'), { recursive: true })

    expect((await failureOf(switchVault('emptied'))).code).toBe(
      'FOLDER_REFUSED',
    )
    expect(await openPath()).toBe(at('open'))
  })

  it('refuses a folder or a name that is not in the list', async () => {
    await createVault(at('open'))
    await createVault(at('elsewhere'))
    await switchVault('open')
    await forgetVault('elsewhere')

    for (const target of [at('elsewhere'), 'elsewhere', 'nothing']) {
      expect((await failureOf(switchVault(target))).code).toBe(
        'VAULT_NOT_LISTED',
      )
    }
    expect(await openPath()).toBe(at('open'))
  })

  it('finds a folder typed in another letter case on Windows', async () => {
    await createVault(at('work'))
    await createVault(at('play'))
    const platform = Object.getOwnPropertyDescriptor(process, 'platform')
    Object.defineProperty(process, 'platform', { value: 'win32' })

    try {
      await switchVault(at('work').toUpperCase())
    } finally {
      if (platform) Object.defineProperty(process, 'platform', platform)
    }
    expect(await openPath()).toBe(at('work'))
  })

  it('refuses a name two vaults share, and names both folders', async () => {
    await createVault(at('a', 'notes'))
    await createVault(at('b', 'notes'))

    const error = await failureOf(switchVault('notes'))
    expect(error.code).toBe('VAULT_NOT_LISTED')
    expect(error.message).toContain(toShownPath(at('a', 'notes')))
    expect(error.message).toContain(toShownPath(at('b', 'notes')))

    await switchVault(at('a', 'notes'))
    expect(await openPath()).toBe(at('a', 'notes'))
  })
})

describe('forgetVault', () => {
  it('takes a vault off the list, and keeps its folder and files', async () => {
    await createVault(at('old'))
    await createVault(at('open'))
    const config = at('old', '.devvault', 'config.json')
    const before = await fs.readFile(config, 'utf8')

    const forgotten = await forgetVault('old')

    expect(forgotten.path).toBe(at('old'))
    expect(await listed()).toEqual([at('open')])
    expect(await fs.readFile(config, 'utf8')).toBe(before)
  })

  it('forgets a missing vault too', async () => {
    await createVault(at('gone'))
    await createVault(at('open'))
    await fs.rm(at('gone'), { recursive: true })

    await forgetVault('gone')
    expect(await listed()).toEqual([at('open')])
  })

  it('refuses the open vault', async () => {
    await createVault(at('other'))
    await createVault(at('open'))

    expect((await failureOf(forgetVault('open'))).code).toBe('VAULT_OPEN')
    expect(await listed()).toEqual([at('other'), at('open')])
  })
})

describe('with DEVVAULT_PATH set', () => {
  it('refuses to switch or forget, as the variable would win', async () => {
    await createVault(at('other'))
    await createVault(at('open'))
    vi.stubEnv('DEVVAULT_PATH', at('open'))

    for (const run of [switchVault('other'), forgetVault('other')]) {
      expect((await failureOf(run)).code).toBe('VAULT_PATH_SET_BY_HAND')
    }
    expect(await openPath()).toBe(at('open'))
    expect(await listed()).toEqual([at('other'), at('open')])
  })
})
