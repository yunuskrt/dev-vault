import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { GitError } from '@/lib/git/errors'
import { createGitService, resetGitCaches } from '@/lib/git/simple-git-service'
import { vaultGitignore } from '@/lib/vault/layout'
import { readVault } from '@/lib/vault/reader'
import { readSettings, saveVaultPath } from '@/lib/vault/settings'
import {
  addRemote,
  checkGit,
  cloneVault,
  connectVault,
  createVault,
  inspectFolder,
} from '@/lib/vault/setup'

const NOTE = `---
id: hello
title: Hello
type: note
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

Hello.
`

const IDENTITY = '[user]\n  name = Vault Tester\n  email = t@example.com\n'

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

const setGitConfig = async (contents: string): Promise<void> => {
  await write('gitconfig', contents)
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
}

// Every file with its text, without what Git keeps
const contentsOf = async (folder: string): Promise<Record<string, string>> => {
  const entries = await fs.readdir(at(folder), {
    recursive: true,
    withFileTypes: true,
  })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => !file.includes(`${path.sep}.git${path.sep}`))

  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        path.relative(at(folder), file).split(path.sep).join('/'),
        await fs.readFile(file, 'utf8'),
      ]),
    ),
  )
}

const failureOf = async (
  run: Promise<unknown>,
): Promise<VaultError | GitError> => {
  const error = await run.then(
    () => null,
    (e: unknown) => e,
  )
  if (error instanceof VaultError || error instanceof GitError) return error
  throw new Error(`Not a known error: ${String(error)}`)
}

// Git can't make a commit, as with a hook or a signing key that fails
const breakCommits = () =>
  setGitConfig(
    `${IDENTITY}[commit]\n  gpgSign = true\n[gpg]\n  program = no-such-program\n`,
  )

const remembered = async (): Promise<string | undefined> =>
  (await readSettings()).vaultPath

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
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-setup-')),
  )
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  await setGitConfig(IDENTITY)
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('inspectFolder', () => {
  it('calls a missing and an empty folder new', async () => {
    await fs.mkdir(at('empty'))
    const fresh = { kind: 'new', isRepository: false }

    expect(await inspectFolder(at('missing/deeper'))).toEqual(fresh)
    expect(await inspectFolder(at('empty'))).toEqual(fresh)
  })

  it('calls a repository with only a README and a license new', async () => {
    await write('repo/README.md')
    await write('repo/LICENSE')
    await write('repo/.gitignore', 'node_modules\n')
    git(at('repo'), 'init')

    expect(await inspectFolder(at('repo'))).toEqual({
      kind: 'new',
      isRepository: true,
    })
  })

  it('knows a vault by its config or by one item', async () => {
    await write('config/.devvault/config.json', '{}')
    await write('item/notes/deep/hello.md', NOTE)
    git(at('item'), 'init')

    expect(await inspectFolder(at('config'))).toEqual({
      kind: 'vault',
      isRepository: false,
    })
    expect(await inspectFolder(at('item'))).toEqual({
      kind: 'vault',
      isRepository: true,
    })
  })

  it.each([
    ['code', 'src/index.ts', 'x'],
    ['notes that are no items', 'notes/todo.md', '# To do'],
    ['an item in the folder of another type', 'prompts/hello.md', NOTE],
  ])('sees other files in a folder with %s', async (_name, file, contents) => {
    await write(`project/${file}`, contents)
    expect(await inspectFolder(at('project'))).toEqual({ kind: 'other-files' })
  })

  it('sees a bigger repository around a folder, missing or not', async () => {
    await write('big/vault/notes/hello.md', NOTE)
    git(at('big'), 'init')
    await fs.symlink(at('big/vault'), at('link'), 'junction')
    const inside = { kind: 'inside-repository' }

    expect(await inspectFolder(at('big/vault'))).toEqual(inside)
    expect(await inspectFolder(at('big/new/deeper'))).toEqual(inside)
    expect(await inspectFolder(at('link'))).toEqual(inside)
  })

  it('accepts a folder in a bigger repository with a .git of its own', async () => {
    await fs.mkdir(at('big/vault'), { recursive: true })
    git(at('big'), 'init')
    git(at('big/vault'), 'init')

    expect(await inspectFolder(at('big/vault'))).toEqual({
      kind: 'new',
      isRepository: true,
    })
  })

  it('knows a file, and a path through one', async () => {
    await write('file.txt')

    expect(await inspectFolder(at('file.txt'))).toEqual({
      kind: 'not-a-folder',
    })
    expect(await inspectFolder(at('file.txt/vault'))).toEqual({
      kind: 'not-a-folder',
    })
  })
})

describe('checkGit', () => {
  it('passes with a name and an email, also for a missing folder', async () => {
    expect(await checkGit(at('missing'))).toEqual({ ok: true })
  })

  it('names a missing identity', async () => {
    await setGitConfig('')
    expect(await checkGit(base)).toEqual({ ok: false, code: 'IDENTITY_UNSET' })
  })

  it('accepts the identity of the repository itself', async () => {
    await setGitConfig('')
    await fs.mkdir(at('repo'))
    git(at('repo'), 'init')
    git(at('repo'), 'config', 'user.name', 'Local')
    git(at('repo'), 'config', 'user.email', 'local@example.com')

    expect(await checkGit(at('repo'))).toEqual({ ok: true })
  })

  it('names a missing Git', async () => {
    vi.stubEnv('PATH', at('no-programs'))
    expect(await checkGit(base)).toEqual({
      ok: false,
      code: 'GIT_NOT_INSTALLED',
    })
  })
})

describe('createVault', () => {
  it('makes a vault with one commit and remembers it', async () => {
    await createVault(at('new/vault'))

    const root = at('new/vault')
    expect(await contentsOf('new/vault')).toEqual({
      '.devvault/config.json': expect.stringContaining('"name": "vault"'),
      '.gitignore': vaultGitignore(),
    })
    expect(git(root, 'log', '--format=%s')).toBe('Set up the vault')
    expect(git(root, 'status', '--porcelain')).toBe('')
    expect(git(root, 'branch', '--show-current')).toBe('main')
    expect(await remembered()).toBe(root)
    expect(await inspectFolder(root)).toEqual({
      kind: 'vault',
      isRepository: true,
    })
  })

  it('works in a repository that is there, on its branch', async () => {
    await write('repo/README.md', 'mine')
    await write('repo/.gitignore', 'node_modules\n')
    git(at('repo'), 'init', '-b', 'trunk')

    await createVault(at('repo'))

    const contents = await contentsOf('repo')
    expect(contents['README.md']).toBe('mine')
    expect(contents['.gitignore']).toBe('node_modules\n')
    expect(contents['.devvault/config.json']).toContain(
      '"defaultBranch": "trunk"',
    )
    expect(git(at('repo'), 'branch', '--show-current')).toBe('trunk')
  })

  it('commits only its own files', async () => {
    await write('repo/README.md', 'mine')
    git(at('repo'), 'init')
    git(at('repo'), 'add', 'README.md')

    await createVault(at('repo'))

    expect(git(at('repo'), 'show', '--name-only', '--format=')).toBe(
      '.devvault/config.json\n.gitignore',
    )
    expect(git(at('repo'), 'status', '--porcelain')).toBe('A  README.md')
  })

  it.each([
    ['other files', 'project/src/index.ts', 'project', /other files/],
    ['a vault', 'vault/notes/hello.md', 'vault', /a vault already/],
    ['a file in its place', 'file.txt', 'file.txt', /not a folder/],
  ])(
    'refuses %s and changes nothing',
    async (_name, file, folder, expected) => {
      await write(file, NOTE)
      await saveVaultPath('/the/old/vault')

      const error = await failureOf(createVault(at(folder)))

      expect(error.code).toBe('FOLDER_REFUSED')
      expect(error.message).toMatch(expected)
      expect(error.message).not.toContain(base)
      expect(await fs.readFile(at(file), 'utf8')).toBe(NOTE)
      expect(await fs.readdir(at(file.split('/')[0])).catch(() => [])).toEqual(
        file.includes('/') ? [file.split('/')[1]] : [],
      )
      expect(await remembered()).toBe('/the/old/vault')
    },
  )

  it('refuses a folder in a bigger repository, and does not make it', async () => {
    await fs.mkdir(at('big'))
    git(at('big'), 'init')

    const error = await failureOf(createVault(at('big/vault')))

    expect(error.message).toMatch(/inside another Git repository/)
    expect(await fs.readdir(at('big'))).toEqual(['.git'])
  })

  it('refuses a .gitignore that hides items, and writes nothing', async () => {
    await write('repo/.gitignore', 'notes/\n')
    git(at('repo'), 'init')

    const error = await failureOf(createVault(at('repo')))

    expect(error.message).toMatch(/hides files that a vault needs/)
    expect(await contentsOf('repo')).toEqual({ '.gitignore': 'notes/\n' })
  })

  it('makes no folder without a name and email in Git', async () => {
    await setGitConfig('')

    expect((await failureOf(createVault(at('vault')))).code).toBe(
      'IDENTITY_UNSET',
    )
    await expect(fs.access(at('vault'))).rejects.toThrow()
  })

  it('makes no folder while the settings are broken', async () => {
    await write('home/settings.json', '{ nope')

    expect((await failureOf(createVault(at('vault')))).code).toBe(
      'SETTINGS_INVALID',
    )
    await expect(fs.access(at('vault'))).rejects.toThrow()
  })

  it.skipIf(process.platform === 'win32')(
    'says so when it may not write there',
    async () => {
      await fs.mkdir(at('locked'), { mode: 0o555 })

      const error = await failureOf(createVault(at('locked/vault')))

      expect(error.code).toBe('FOLDER_REFUSED')
      expect(error.message).toMatch(/can't read and write/)
      expect(error.message).not.toContain(base)
    },
  )
})

describe('createVault after a first try that failed', () => {
  const failOnce = async (): Promise<VaultError | GitError> => {
    await breakCommits()
    const error = await failureOf(createVault(at('vault')))
    await setGitConfig(IDENTITY)
    return error
  }

  it('says what is wrong, then finishes the same folder', async () => {
    const error = await failOnce()

    expect(error.code).toBe('GIT_FAILED')
    expect(error.message).toMatch(/first commit.*set up the same folder again/)
    expect(await remembered()).toBeUndefined()
    expect(await inspectFolder(at('vault'))).toEqual({
      kind: 'new',
      isRepository: true,
    })

    await createVault(at('vault'))

    expect(git(at('vault'), 'show', '--name-only', '--format=')).toBe(
      '.devvault/config.json\n.gitignore',
    )
    expect(git(at('vault'), 'status', '--porcelain')).toBe('')
    expect(await remembered()).toBe(at('vault'))
  })

  it('keeps what the user changed, and leaves their .gitignore', async () => {
    await failOnce()
    const config = '{ "schemaVersion": 1, "name": "Mine" }'
    await write('vault/.devvault/config.json', config)
    await write('vault/.gitignore', 'mine\n')
    git(at('vault'), 'reset')

    await createVault(at('vault'))

    expect((await contentsOf('vault'))['.devvault/config.json']).toBe(config)
    expect(git(at('vault'), 'show', '--name-only', '--format=')).toBe(
      '.devvault/config.json',
    )
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? .gitignore')
  })

  it('does not commit a config that is broken by now', async () => {
    await failOnce()
    await write('vault/.devvault/config.json', '{ nope')

    expect((await failureOf(createVault(at('vault')))).code).toBe(
      'CONFIG_INVALID',
    )
    expect(await createGitService(at('vault')).log()).toEqual([])
  })
})

describe('a path that the system refuses', () => {
  it.each([
    ['is too long', () => at('x'.repeat(300))],
    ['holds a null byte', () => at('a\0b')],
  ])('is refused without the path when it %s', async (_name, folder) => {
    for (const run of [inspectFolder, createVault, connectVault]) {
      const error = await failureOf(run(folder()))

      expect(error.code).toBe('FOLDER_REFUSED')
      expect(error.message).toMatch(/can't use that folder/)
      expect(error.message).not.toContain(base)
    }
  })
})

describe('connectVault', () => {
  it('remembers a vault and writes nothing in it', async () => {
    await write('vault/notes/hello.md', NOTE)
    git(at('vault'), 'init')

    await connectVault(at('vault'))

    expect(await remembered()).toBe(at('vault'))
    expect(await contentsOf('vault')).toEqual({ 'notes/hello.md': NOTE })
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? notes/')
  })

  it('starts Git only when asked, and commits nothing', async () => {
    await write('vault/notes/hello.md', NOTE)

    await connectVault(at('vault'))
    expect(await fs.readdir(at('vault'))).toEqual(['notes'])

    await connectVault(at('vault'), { startGit: true })
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? notes/')
    expect(await createGitService(at('vault')).log()).toEqual([])
  })

  it.each([
    ['an empty folder', 'empty/.keep', 'empty', /no vault/],
    ['other files', 'project/src/a.ts', 'project', /no vault/],
  ])('refuses %s', async (_name, file, folder, expected) => {
    await write(file)

    const error = await failureOf(connectVault(at(folder)))

    expect(error.message).toMatch(expected)
    expect(await remembered()).toBeUndefined()
  })

  it('refuses a vault in a bigger repository', async () => {
    await write('big/vault/notes/hello.md', NOTE)
    git(at('big'), 'init')

    const error = await failureOf(connectVault(at('big/vault')))

    expect(error.message).toMatch(/inside another Git repository/)
    expect(await remembered()).toBeUndefined()
  })

  it('does not remember a vault whose config is broken', async () => {
    await write('vault/.devvault/config.json', '{ nope')

    expect((await failureOf(connectVault(at('vault')))).code).toBe(
      'CONFIG_INVALID',
    )
    expect(await remembered()).toBeUndefined()
  })

  it.skipIf(process.platform === 'win32')(
    'refuses a vault it may not write in',
    async () => {
      await write('vault/notes/hello.md', NOTE)
      await fs.chmod(at('vault'), 0o555)

      const error = await failureOf(connectVault(at('vault')))
      await fs.chmod(at('vault'), 0o755)

      expect(error.message).toMatch(/can't read and write/)
      expect(await remembered()).toBeUndefined()
    },
  )
})

describe('cloneVault', () => {
  it('connects a vault from another computer', async () => {
    const remote = await makeRemoteVault()

    expect(await cloneVault(remote, at('new/vault'))).toEqual({
      kind: 'connected',
    })

    const { items } = await readVault(at('new/vault'))
    expect(items.map(({ title }) => title)).toEqual(['Hello'])
    expect(await remembered()).toBe(at('new/vault'))
    expect(await createGitService(at('new/vault')).sync()).toEqual({
      kind: 'up-to-date',
    })
  })

  it('creates a vault in an empty repository, ready for Sync', async () => {
    git(base, 'init', '--bare', '-b', 'main', 'empty.git')
    await fs.mkdir(at('vault'))

    expect(await cloneVault(at('empty.git'), at('vault'))).toEqual({
      kind: 'created',
    })
    expect(await createGitService(at('vault')).sync()).toEqual({
      kind: 'pushed',
      commits: 1,
    })
    expect(git(at('empty.git'), 'log', '--format=%s', 'main')).toBe(
      'Set up the vault',
    )
  })

  it('finds the vault when the remote names a branch it lacks', async () => {
    const remote = await makeRemoteVault()
    git(remote, 'symbolic-ref', 'HEAD', 'refs/heads/gone')

    expect(await cloneVault(remote, at('vault'))).toEqual({
      kind: 'connected',
    })
    expect(git(at('vault'), 'status', '-sb')).toBe('## main...origin/main')
  })

  it('keeps a clone that is no vault, but does not use it', async () => {
    await write('project/src/index.ts')
    git(at('project'), 'init')
    git(at('project'), 'add', '.')
    git(at('project'), 'commit', '-m', 'Code')

    const error = await failureOf(cloneVault(at('project'), at('vault')))

    expect(error.code).toBe('FOLDER_REFUSED')
    expect(error.message).toMatch(/still there/)
    expect(await contentsOf('vault')).toEqual({ 'src/index.ts': 'x' })
    expect(await remembered()).toBeUndefined()
  })

  it('says that the clone stayed when its config is broken', async () => {
    await write('source/.devvault/config.json', '{ nope')
    const remote = await makeRemoteVault()

    const error = await failureOf(cloneVault(remote, at('vault')))

    expect(error.code).toBe('CONFIG_INVALID')
    expect(error.message).toMatch(/not valid JSON.*clone is still there/)
    expect(await remembered()).toBeUndefined()

    await write('vault/.devvault/config.json', '{}')
    await connectVault(at('vault'))
    expect(await remembered()).toBe(at('vault'))
  })

  it('says that the clone stayed when the first commit fails', async () => {
    git(base, 'init', '--bare', '-b', 'main', 'empty.git')
    await breakCommits()

    const error = await failureOf(cloneVault(at('empty.git'), at('vault')))

    expect(error.code).toBe('GIT_FAILED')
    expect(error.message).toMatch(/first commit.*clone is still there/)
  })

  it('refuses a folder that holds anything, also a vault', async () => {
    const remote = await makeRemoteVault()
    await write('vault/notes/mine.md', NOTE)
    await write('hidden/.env')

    for (const folder of ['vault', 'hidden']) {
      const error = await failureOf(cloneVault(remote, at(folder)))
      expect(error.message).toMatch(/isn't empty/)
    }
    expect(await contentsOf('vault')).toEqual({ 'notes/mine.md': NOTE })
  })

  it('refuses a folder in a bigger repository', async () => {
    const remote = await makeRemoteVault()

    const error = await failureOf(cloneVault(remote, at('source/vault')))

    expect(error.message).toMatch(/inside another Git repository/)
    await expect(fs.access(at('source/vault'))).rejects.toThrow()
  })

  it('leaves nothing behind when the address is wrong', async () => {
    const error = await failureOf(cloneVault(at('gone.git'), at('vault')))

    expect(error.code).toBe('REMOTE_UNREACHABLE')
    expect(error.message).not.toContain(base)
    await expect(fs.access(at('vault'))).rejects.toThrow()
    expect(await remembered()).toBeUndefined()
  })

  it('says so when the login fails, and shows no part of it', async () => {
    const server = http.createServer((_request, response) => {
      response.writeHead(401, { 'WWW-Authenticate': 'Basic' }).end()
    })
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    )
    const { port } = server.address() as AddressInfo
    const address = `http://someone:s3cret@127.0.0.1:${port}/vault.git`

    const error = await failureOf(cloneVault(address, at('vault')))
    server.close()

    expect(error.code).toBe('AUTH_FAILED')
    expect(error.message).not.toMatch(/someone|s3cret/)
    await expect(fs.access(at('vault'))).rejects.toThrow()
  })

  it.each([
    ['nothing', '  '],
    ['a Git option', '--upload-pack=touch pwned'],
    ['a program', 'ext::sh -c touch% pwned'],
    ['a second line', 'https://example.com/a.git\n--bare'],
  ])('refuses an address that is %s', async (_name, address) => {
    expect((await failureOf(cloneVault(address, at('vault')))).code).toBe(
      'ADDRESS_INVALID',
    )
    await expect(fs.access(at('vault'))).rejects.toThrow()
  })
})

describe('addRemote', () => {
  it('adds an empty repository, and the first Sync pushes to it', async () => {
    git(base, 'init', '--bare', 'empty.git')
    await createVault(at('vault'))

    await addRemote(at('vault'), at('empty.git'))

    expect(git(at('vault'), 'remote', 'get-url', 'origin')).toBe(
      at('empty.git'),
    )
    expect(await createGitService(at('vault')).sync()).toEqual({
      kind: 'pushed',
      commits: 1,
    })
  })

  it('works before the first commit of an empty vault', async () => {
    git(base, 'init', '--bare', 'empty.git')
    await write('vault/.devvault/config.json', '{}')
    await connectVault(at('vault'), { startGit: true })

    await addRemote(at('vault'), at('empty.git'))

    expect(git(at('vault'), 'remote')).toBe('origin')
  })

  it('refuses a repository that already has commits', async () => {
    const remote = await makeRemoteVault()
    await createVault(at('vault'))

    expect((await failureOf(addRemote(at('vault'), remote))).code).toBe(
      'REMOTE_NOT_EMPTY',
    )
    expect(git(at('vault'), 'remote')).toBe('')
  })

  it('never replaces a remote', async () => {
    git(base, 'init', '--bare', 'first.git')
    git(base, 'init', '--bare', 'second.git')
    await createVault(at('vault'))
    await addRemote(at('vault'), at('first.git'))

    expect(
      (await failureOf(addRemote(at('vault'), at('second.git')))).code,
    ).toBe('REMOTE_EXISTS')
    expect(git(at('vault'), 'remote', 'get-url', 'origin')).toBe(
      at('first.git'),
    )
  })

  it('accepts the remote that it has already, also after a push', async () => {
    git(base, 'init', '--bare', 'first.git')
    await createVault(at('vault'))
    await addRemote(at('vault'), at('first.git'))
    await createGitService(at('vault')).sync()

    await addRemote(at('vault'), at('first.git'))

    expect(git(at('vault'), 'remote', 'get-url', 'origin')).toBe(
      at('first.git'),
    )
  })

  it('adds nothing when the address can not be reached', async () => {
    await createVault(at('vault'))

    expect((await failureOf(addRemote(at('vault'), at('gone.git')))).code).toBe(
      'REMOTE_UNREACHABLE',
    )
    expect(git(at('vault'), 'remote')).toBe('')
  })

  it('needs a vault that is in Git', async () => {
    await write('vault/notes/hello.md', NOTE)

    expect((await failureOf(addRemote(at('vault'), at('x.git')))).code).toBe(
      'NOT_A_REPOSITORY',
    )
    expect((await failureOf(addRemote(at('none'), at('x.git')))).code).toBe(
      'FOLDER_REFUSED',
    )
  })
})
