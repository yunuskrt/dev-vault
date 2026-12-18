import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mocked because it throws outside a request, and to check its scope
const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock('next/cache', () => ({ revalidatePath }))

const {
  addRemoteFromSetup,
  addRemoteToVault,
  changeVaultRemote,
  checkSetupFolder,
  cloneVaultFromSetup,
  connectVaultFromSetup,
  createVaultFromSetup,
  forgetVaultFromList,
  readOpenVaultKey,
  removeVaultRemote,
  switchToVault,
} = await import('@/actions/setup')
const { toShownPath } = await import('@/lib/filesystem/paths')
const { resetGitCaches } = await import('@/lib/git/simple-git-service')
const { listedPaths, readSettings } = await import('@/lib/vault/settings')
const { createVault } = await import('@/lib/vault/setup')

const NOTE = `---
id: hello
title: Hello
type: note
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

Hello.
`

// No saved logins: a test must never reach this Mac's keychain
const IDENTITY =
  '[user]\n  name = Vault Tester\n  email = t@example.com\n[credential]\n  helper =\n'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

const write = async (file: string, contents = 'x'): Promise<void> => {
  await fs.mkdir(path.dirname(at(file)), { recursive: true })
  await fs.writeFile(at(file), contents, 'utf8')
}

const exists = (file: string): Promise<boolean> =>
  fs.access(file).then(
    () => true,
    () => false,
  )

const saved = async (): Promise<string | undefined> =>
  (await readSettings()).vaultPath

const makeEmptyRemote = (): string => {
  git(base, 'init', '--bare', '-b', 'main', 'empty.git')
  return at('empty.git')
}

// A bare repository with a vault in it, as another computer pushed it
const makeRemoteVault = async (): Promise<string> => {
  await write('source/notes/hello.md', NOTE)
  git(at('source'), 'init', '-b', 'main')
  git(at('source'), 'add', '.')
  git(at('source'), 'commit', '-m', 'A vault')
  git(base, 'clone', '--bare', 'source', 'remote.git')
  return at('remote.git')
}

beforeEach(async () => {
  resetGitCaches()
  revalidatePath.mockClear()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-setup-action-')),
  )
  // Empty, not left out: .env.local could name the real vault
  vi.stubEnv('DEVVAULT_PATH', '')
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  await write('gitconfig', IDENTITY)
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('checkSetupFolder', () => {
  it('accepts a new folder for a new vault', async () => {
    expect(
      await checkSetupFolder({ folder: at('new'), use: 'create' }),
    ).toEqual({
      success: true,
      data: { isVault: false, isRepository: false },
    })
  })

  it('offers a vault that is there when asked to create one', async () => {
    await write('vault/notes/hello.md', NOTE)

    expect(
      await checkSetupFolder({ folder: at('vault'), use: 'create' }),
    ).toEqual({
      success: true,
      data: { isVault: true, isRepository: false },
    })
  })

  it('puts a refused folder under the folder field', async () => {
    await fs.mkdir(at('empty'))

    const result = await checkSetupFolder({
      folder: at('empty'),
      use: 'connect',
    })

    expect(result).toEqual({
      success: false,
      error: 'There is no vault in that folder.',
      code: 'FOLDER_REFUSED',
    })
  })

  it('refuses a relative path, which would land beside the app', async () => {
    const result = await checkSetupFolder({ folder: 'vault', use: 'create' })

    expect(result).toEqual({
      success: false,
      error: 'Use a full path, such as ~/devvault.',
      code: 'FOLDER_REFUSED',
    })
  })

  it('keeps the paths of the app out of a refusal', async () => {
    // The app's own folder is a repository, so a vault can't go in it
    const inside = path.join(process.cwd(), 'no-such-vault')

    const result = await checkSetupFolder({ folder: inside, use: 'create' })

    expect(result.code).toBe('FOLDER_REFUSED')
    expect(result.error).not.toContain(process.cwd())
    expect(await exists(inside)).toBe(false)
  })
})

describe('createVaultFromSetup', () => {
  it('makes the vault, saves it and opens it', async () => {
    const result = await createVaultFromSetup({ folder: at('vault') })

    expect(result).toEqual({ success: true, data: { remoteError: null } })
    expect(await exists(at('vault/.devvault/config.json'))).toBe(true)
    expect(await saved()).toBe(at('vault'))
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('adds the remote it was given', async () => {
    const remote = makeEmptyRemote()

    await createVaultFromSetup({ folder: at('vault'), remote })

    expect(git(at('vault'), 'remote', 'get-url', 'origin')).toBe(remote)
  })

  it('refuses an unsafe address before it makes anything', async () => {
    // `ext::` would run a program
    const result = await createVaultFromSetup({
      folder: at('vault'),
      remote: 'ext::sh -c true',
    })

    expect(result.code).toBe('ADDRESS_REFUSED')
    expect(await exists(at('vault'))).toBe(false)
    expect(await saved()).toBeUndefined()
  })

  it('keeps the vault when its remote is refused, and asks again', async () => {
    // A remote with commits would mix two histories
    const full = await makeRemoteVault()

    const result = await createVaultFromSetup({
      folder: at('vault'),
      remote: full,
    })

    expect(result.success).toBe(true)
    expect(result.data?.remoteError).toMatch(/empty/i)
    expect(await saved()).toBe(at('vault'))
    // Or the screen would go before it could ask for another address
    expect(revalidatePath).not.toHaveBeenCalled()

    const retry = await addRemoteFromSetup({
      folder: at('vault'),
      address: makeEmptyRemote(),
    })

    expect(retry).toEqual({ success: true, data: null })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })
})

describe('connectVaultFromSetup', () => {
  it('uses a vault that is there, and starts Git when asked', async () => {
    await write('vault/notes/hello.md', NOTE)

    const result = await connectVaultFromSetup({
      folder: at('vault'),
      startGit: true,
    })

    expect(result).toEqual({ success: true, data: null })
    expect(await exists(at('vault/.git'))).toBe(true)
    expect(await saved()).toBe(at('vault'))
  })

  it('leaves Git alone when not asked', async () => {
    await write('vault/notes/hello.md', NOTE)

    await connectVaultFromSetup({ folder: at('vault'), startGit: false })

    expect(await exists(at('vault/.git'))).toBe(false)
  })
})

describe('cloneVaultFromSetup', () => {
  it('clones a vault and opens it', async () => {
    const remote = await makeRemoteVault()

    const result = await cloneVaultFromSetup({
      address: remote,
      folder: at('clone'),
    })

    expect(result).toEqual({ success: true, data: { kind: 'connected' } })
    expect(await exists(at('clone/notes/hello.md'))).toBe(true)
    expect(await saved()).toBe(at('clone'))
  })

  it('refuses a folder that is not empty', async () => {
    const remote = await makeRemoteVault()
    await write('full/file.txt')

    const result = await cloneVaultFromSetup({
      address: remote,
      folder: at('full'),
    })

    expect(result.code).toBe('FOLDER_REFUSED')
  })

  it('puts an address that does not work under the address field', async () => {
    const result = await cloneVaultFromSetup({
      address: at('no-such-remote.git'),
      folder: at('clone'),
    })

    expect(result.code).toBe('ADDRESS_REFUSED')
    expect(await saved()).toBeUndefined()
  })
})

describe('addRemoteToVault', () => {
  const remoteOf = (folder: string): string =>
    git(folder, 'remote', 'get-url', 'origin')

  it('adds the remote to the open vault, so Sync can push', async () => {
    await createVaultFromSetup({ folder: at('vault') })
    revalidatePath.mockClear()
    const remote = makeEmptyRemote()

    expect(await addRemoteToVault({ address: remote })).toEqual({
      success: true,
      data: null,
    })
    expect(remoteOf(at('vault'))).toBe(remote)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('adds it to the vault that DEVVAULT_PATH names', async () => {
    await createVault(at('vault'))
    vi.stubEnv('DEVVAULT_PATH', at('vault'))
    const remote = makeEmptyRemote()

    expect((await addRemoteToVault({ address: remote })).success).toBe(true)
    expect(remoteOf(at('vault'))).toBe(remote)
  })

  it.each([
    ['a repository that has commits', () => makeRemoteVault(), /empty/i],
    ['an unsafe address', async () => 'ext::sh -c true', /address/i],
    ['no address at all', async () => '  ', /Name a Git address/],
  ])('refuses %s, under the address field', async (_name, make, reason) => {
    await createVaultFromSetup({ folder: at('vault') })
    revalidatePath.mockClear()

    const result = await addRemoteToVault({ address: await make() })

    expect(result).toMatchObject({ success: false, code: 'ADDRESS_REFUSED' })
    expect(result.error).toMatch(reason)
    expect(git(at('vault'), 'remote')).toBe('')
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('refuses a second remote, under the address field', async () => {
    await createVaultFromSetup({ folder: at('vault') })
    const first = makeEmptyRemote()
    await addRemoteToVault({ address: first })

    const result = await addRemoteToVault({ address: at('other.git') })

    expect(result).toMatchObject({ success: false, code: 'ADDRESS_REFUSED' })
    expect(remoteOf(at('vault'))).toBe(first)
  })

  it('says so for a vault that is not in Git', async () => {
    await write('vault/notes/hello.md', NOTE)
    await connectVaultFromSetup({ folder: at('vault'), startGit: false })

    const result = await addRemoteToVault({ address: makeEmptyRemote() })

    expect(result.success).toBe(false)
    expect(result.code).toBeUndefined()
    expect(result.error).toMatch(/git init/)
  })

  it('keeps a login in the address out of the message', async () => {
    await createVaultFromSetup({ folder: at('vault') })

    // Nothing listens on port 9 here, so Git fails at once
    const result = await addRemoteToVault({
      address: 'https://someone:s3cret-token@127.0.0.1:9/vault.git',
    })

    expect(result).toMatchObject({ success: false, code: 'ADDRESS_REFUSED' })
    expect(result.error).not.toContain('s3cret')
    expect(result.error).not.toContain('someone')
  })
})

describe('changeVaultRemote and removeVaultRemote', () => {
  const remoteOf = (folder: string): string =>
    git(folder, 'remote', 'get-url', 'origin')

  it('changes the remote of the open vault, then removes it', async () => {
    await createVaultFromSetup({ folder: at('vault') })
    git(at('vault'), 'remote', 'add', 'origin', at('gone.git'))
    const remote = makeEmptyRemote()
    const done = { success: true, data: null }
    revalidatePath.mockClear()

    expect(await changeVaultRemote({ address: remote })).toEqual(done)
    expect(remoteOf(at('vault'))).toBe(remote)

    expect(await removeVaultRemote()).toEqual(done)
    expect(git(at('vault'), 'remote')).toBe('')
    expect(revalidatePath).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['another project', () => makeRemoteVault(), /aren't from this vault/],
    ['an unsafe address', async () => 'ext::sh -c true', /address/i],
    ['no address at all', async () => '  ', /Name a Git address/],
    [
      'an address with a login',
      async () => 'https://someone:s3cret-token@127.0.0.1:9/vault.git',
      /^(?!.*(s3cret|someone))/,
    ],
  ])('refuses %s, under the address field', async (_name, make, reason) => {
    await createVaultFromSetup({ folder: at('vault') })
    const first = makeEmptyRemote()
    await addRemoteToVault({ address: first })

    const result = await changeVaultRemote({ address: await make() })

    expect(result).toMatchObject({ success: false, code: 'ADDRESS_REFUSED' })
    expect(result.error).toMatch(reason)
    expect(remoteOf(at('vault'))).toBe(first)
  })

  it('never touches the repository around a vault not in Git', async () => {
    git(base, 'init', at('project'))
    git(at('project'), 'remote', 'add', 'origin', at('project.git'))
    await write('project/vault/notes/hello.md', NOTE)
    vi.stubEnv('DEVVAULT_PATH', at('project/vault'))

    const results = [
      await changeVaultRemote({ address: makeEmptyRemote() }),
      await removeVaultRemote(),
    ]

    for (const result of results) expect(result.error).toMatch(/git init/)
    expect(remoteOf(at('project'))).toBe(at('project.git'))
  })
})

describe('switchToVault and forgetVaultFromList', () => {
  it('opens another listed vault, given as Settings shows it', async () => {
    await createVault(at('work'))
    await createVault(at('notes'))
    const before = await readOpenVaultKey()
    revalidatePath.mockClear()

    const result = await switchToVault({ path: toShownPath(at('work')) })

    expect(result).toEqual({ success: true, data: { name: 'work' } })
    expect(await saved()).toBe(at('work'))
    expect(await readOpenVaultKey()).not.toBe(before)
    // Every page shows the vault, so every page is drawn again
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('takes a folder in the home folder, as the list shows it with ~', async () => {
    vi.stubEnv('HOME', base)
    vi.stubEnv('USERPROFILE', base)
    await createVault(at('work'))
    await createVault(at('notes'))
    const shown = toShownPath(at('work'))
    expect(shown).toBe(path.join('~', 'work'))

    expect(await switchToVault({ path: shown })).toEqual({
      success: true,
      data: { name: 'work' },
    })
    expect(await saved()).toBe(at('work'))

    const forgotten = await forgetVaultFromList({
      path: toShownPath(at('notes')),
    })
    expect(forgotten.success).toBe(true)
    expect(listedPaths(await readSettings())).toEqual([at('work')])
  })

  it('refuses a name, or a folder that is not in the list', async () => {
    await createVault(at('work'))
    await createVault(at('notes'))
    await write('stray/.devvault/config.json', '{"version":1}')

    const byName = await switchToVault({ path: 'work' })
    const stray = await switchToVault({ path: at('stray') })

    expect(byName).toMatchObject({
      success: false,
      error: 'Choose a vault from the list.',
    })
    expect(stray.success).toBe(false)
    expect(await saved()).toBe(at('notes'))
  })

  it('forgets a vault but keeps its folder', async () => {
    await createVault(at('work'))
    await createVault(at('notes'))

    const result = await forgetVaultFromList({ path: at('work') })

    expect(result).toEqual({ success: true, data: null })
    expect(listedPaths(await readSettings())).toEqual([at('notes')])
    expect(await exists(at('work/.devvault/config.json'))).toBe(true)
  })

  it('refuses to forget the open vault', async () => {
    await createVault(at('notes'))

    const result = await forgetVaultFromList({ path: at('notes') })

    expect(result.success).toBe(false)
    expect(listedPaths(await readSettings())).toEqual([at('notes')])
  })

  it('gives no key, and no error, when no vault opens', async () => {
    expect(await readOpenVaultKey()).toBeNull()
  })
})

describe('with DEVVAULT_PATH set by hand', () => {
  it('sets up nothing, as the saved vault would be ignored', async () => {
    vi.stubEnv('DEVVAULT_PATH', at('elsewhere'))
    await write('vault/notes/hello.md', NOTE)
    const remote = await makeRemoteVault()

    const results = [
      await checkSetupFolder({ folder: at('new'), use: 'create' }),
      await createVaultFromSetup({ folder: at('new') }),
      await connectVaultFromSetup({ folder: at('vault'), startGit: true }),
      await cloneVaultFromSetup({ address: remote, folder: at('clone') }),
      await addRemoteFromSetup({ folder: at('vault'), address: remote }),
      await switchToVault({ path: at('vault') }),
      await forgetVaultFromList({ path: at('vault') }),
    ]

    for (const result of results) {
      expect(result.success).toBe(false)
      expect(result.error).toMatch(/DEVVAULT_PATH/)
      expect(result.error).toContain('`~/.devvault/.env` or the terminal')
    }
    expect(await exists(at('new'))).toBe(false)
    expect(await exists(at('clone'))).toBe(false)
    expect(await exists(at('vault/.git'))).toBe(false)
    expect(await exists(at('home'))).toBe(false)
  })
})
