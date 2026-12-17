import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addOrigin,
  addressAfterRemoval,
  changeRemoteAddress,
  remoteAddress,
  removeRemoteInUse,
} from '@/lib/git/remote'
import { createGitService, resetGitCaches } from '@/lib/git/simple-git-service'

const IDENTITY =
  '[user]\n  name = Vault Tester\n  email = t@example.com\n[credential]\n  helper =\n[init]\n  defaultBranch = main\n'

let base: string
let vault: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

const bare = (name: string): string => {
  git(base, 'init', '--bare', name)
  return at(name)
}

const commit = async (
  root: string,
  file: string,
  body = file,
): Promise<string> => {
  await fs.writeFile(path.join(root, file), `${body}\n`, 'utf8')
  git(root, 'add', '-A')
  git(root, 'commit', '-m', `add ${file}`)
  return git(root, 'rev-parse', 'HEAD')
}

// Another project, with a history of its own
const foreign = async (): Promise<string> => {
  const root = at('foreign')
  git(base, 'init', root)
  await commit(root, 'code.js')
  return root
}

// The repository after a move, and one commit further than the vault
const movedAhead = async (): Promise<string> => {
  const moved = at('moved.git')
  git(base, 'clone', '--bare', vault, moved)
  git(base, 'clone', moved, at('other'))
  await commit(at('other'), 'theirs.md')
  git(at('other'), 'push')
  return moved
}

const codeOf = async (work: Promise<unknown>): Promise<string> =>
  work.then(
    () => 'no error',
    (error: { code: string }) => error.code,
  )

const tracking = async (): Promise<string | null> =>
  (await createGitService(vault).status()).tracking

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-remote-test-')),
  )
  await fs.writeFile(at('gitconfig'), IDENTITY, 'utf8')
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
  vault = at('vault')
  git(base, 'init', vault)
  await commit(vault, 'mine.md')
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('changeRemoteAddress', () => {
  it('moves to an empty repository, and the next Sync fills it', async () => {
    await addOrigin(vault, bare('old.git'))
    await createGitService(vault).sync()
    const next = bare('next.git')

    await changeRemoteAddress(vault, next)

    expect(await remoteAddress(vault)).toBe(next)
    // Not "Synced", which the old repository would still say
    expect(await tracking()).toBeNull()
    expect(await createGitService(vault).sync()).toEqual({
      kind: 'pushed',
      commits: 1,
    })
    expect(git(next, 'rev-parse', 'main')).toBe(git(vault, 'rev-parse', 'main'))
  })

  it('accepts this vault at another address, also when it is ahead', async () => {
    await addOrigin(vault, bare('old.git'))
    await createGitService(vault).sync()

    await changeRemoteAddress(vault, await movedAhead())

    expect(await createGitService(vault).status()).toMatchObject({
      tracking: 'origin/main',
      behind: 1,
    })
    expect(await createGitService(vault).sync()).toEqual({
      kind: 'pulled',
      commits: 1,
    })
  })

  it('refuses another project, and keeps it out of the vault', async () => {
    const old = bare('old.git')
    await addOrigin(vault, old)
    const other = await foreign()

    expect(await codeOf(changeRemoteAddress(vault, other))).toBe(
      'REMOTE_NOT_EMPTY',
    )

    expect(await remoteAddress(vault)).toBe(old)
    const theirs = git(other, 'rev-parse', 'HEAD')
    expect(() => git(vault, 'cat-file', '-e', theirs)).toThrow()
  })

  it('keeps the old address when the new one can not be reached', async () => {
    const old = bare('old.git')
    await addOrigin(vault, old)
    await createGitService(vault).sync()

    expect(await codeOf(changeRemoteAddress(vault, at('gone.git')))).toBe(
      'REMOTE_UNREACHABLE',
    )

    expect(await remoteAddress(vault)).toBe(old)
    expect(await tracking()).toBe('origin/main')
  })

  it('pushes to the new one, also with a separate push address', async () => {
    const old = bare('old.git')
    await addOrigin(vault, old)
    git(vault, 'remote', 'set-url', '--push', 'origin', old)
    git(vault, 'remote', 'set-url', '--add', 'origin', at('mirror.git'))
    const next = bare('next.git')

    await changeRemoteAddress(vault, next)
    await createGitService(vault).sync()

    expect(git(vault, 'remote', '-v')).not.toMatch(/old\.git|mirror\.git/)
    expect(git(next, 'branch', '--list')).toContain('main')
    expect(git(old, 'branch', '--list')).toBe('')
  })

  it('changes the remote that the branch follows, not origin', async () => {
    const used = bare('used.git')
    git(vault, 'remote', 'add', 'work', used)
    git(vault, 'push', '-u', 'work', 'main')
    const unused = bare('unused.git')
    git(vault, 'remote', 'add', 'origin', unused)
    const next = bare('next.git')
    expect(await remoteAddress(vault)).toBe(used)

    await changeRemoteAddress(vault, next)

    expect(git(vault, 'remote', 'get-url', 'work')).toBe(next)
    expect(git(vault, 'remote', 'get-url', 'origin')).toBe(unused)
  })

  it('does not show the old state when the fetch after it fails', async () => {
    await addOrigin(vault, bare('old.git'))
    await createGitService(vault).sync()
    // Only a fetch by name uses this, so the check before still works
    git(vault, 'config', 'remote.origin.uploadpack', 'no-such-program')
    const next = bare('next.git')

    await changeRemoteAddress(vault, next)

    expect(await remoteAddress(vault)).toBe(next)
    expect(await tracking()).toBeNull()
  })

  it('says so when the remote is gone meanwhile', async () => {
    await expect(changeRemoteAddress(vault, bare('next.git'))).rejects.toThrow(
      'no remote any more',
    )
  })
})

describe('the check for the same vault', () => {
  // An address that only works with the settings of the vault
  const short = (): string =>
    `[url "${base.replaceAll(path.sep, '/')}/"]\n  insteadOf = "work:"\n`

  it('uses the connection settings of the vault itself', async () => {
    await movedAhead()
    await fs.appendFile(path.join(vault, '.git', 'config'), short(), 'utf8')

    await addOrigin(vault, 'work:moved.git')

    expect(await createGitService(vault).sync()).toMatchObject({
      kind: 'pulled',
    })
  })

  it('uses the settings that the user has for its folder', async () => {
    await movedAhead()
    await fs.writeFile(at('work.cfg'), short(), 'utf8')
    const folder = vault.replaceAll(path.sep, '/')
    await fs.appendFile(
      at('gitconfig'),
      `[includeIf "gitdir:${folder}/"]\n  path = work.cfg\n`,
      'utf8',
    )

    await addOrigin(vault, 'work:moved.git')

    expect(git(vault, 'config', 'remote.origin.url')).toBe('work:moved.git')
  })

  it('works where Git refuses to use a bare repository', async () => {
    const moved = await movedAhead()
    await fs.appendFile(
      at('gitconfig'),
      '[safe]\n  bareRepository = explicit\n',
      'utf8',
    )

    await addOrigin(vault, moved)

    expect(await remoteAddress(vault)).toBe(moved)
  })

  it('knows a shallow clone of the vault, and still no other project', async () => {
    const moved = await movedAhead()
    const shallow = at('shallow')
    git(base, 'clone', '--depth', '1', pathToFileURL(moved).href, shallow)
    git(shallow, 'remote', 'remove', 'origin')

    expect(await codeOf(addOrigin(shallow, await foreign()))).toBe(
      'REMOTE_NOT_EMPTY',
    )
    await addOrigin(shallow, moved)

    expect(await remoteAddress(shallow)).toBe(moved)
  })
})

describe('addressAfterRemoval', () => {
  it('is the remote that Sync then really uses', async () => {
    const used = bare('used.git')
    git(vault, 'remote', 'add', 'work', used)
    git(vault, 'push', '-u', 'work', 'main')
    git(vault, 'remote', 'add', 'another', bare('another.git'))
    git(vault, 'remote', 'add', 'origin', bare('origin.git'))

    const next = await addressAfterRemoval(vault)
    await removeRemoteInUse(vault)

    expect(next).toBe(at('origin.git'))
    expect(await remoteAddress(vault)).toBe(next)
  })

  it('is null without another remote', async () => {
    await addOrigin(vault, bare('only.git'))

    expect(await addressAfterRemoval(vault)).toBeNull()
  })
})

describe('removeRemoteInUse', () => {
  it('keeps every commit, branch and uncommitted edit', async () => {
    await addOrigin(vault, bare('old.git'))
    await createGitService(vault).sync()
    const head = await commit(vault, 'unpushed.md')
    git(vault, 'branch', 'ideas')
    await fs.writeFile(path.join(vault, 'mine.md'), 'edited\n', 'utf8')

    await removeRemoteInUse(vault)

    expect(await remoteAddress(vault)).toBeNull()
    expect(git(vault, 'rev-parse', 'main', 'ideas')).toBe(`${head}\n${head}`)
    expect(await fs.readFile(path.join(vault, 'mine.md'), 'utf8')).toBe(
      'edited\n',
    )
    expect(git(at('old.git'), 'branch', '--list')).toContain('main')
  })

  it('does nothing without a remote', async () => {
    await expect(removeRemoteInUse(vault)).resolves.toBeUndefined()
  })
})

describe('addOrigin, after a remote was removed', () => {
  it('takes the same repository back, and pulls what is new there', async () => {
    const moved = await movedAhead()

    await addOrigin(vault, moved)

    expect(await createGitService(vault).status()).toMatchObject({
      tracking: 'origin/main',
      behind: 1,
    })
    expect(await createGitService(vault).sync()).toEqual({
      kind: 'pulled',
      commits: 1,
    })
  })

  it('refuses another project', async () => {
    const other = await foreign()

    expect(await codeOf(addOrigin(vault, other))).toBe('REMOTE_NOT_EMPTY')
    expect(git(vault, 'remote')).toBe('')
  })

  it('refuses commits it can not compare with, before its own first', async () => {
    const fresh = at('fresh')
    git(base, 'init', fresh)

    expect(await codeOf(addOrigin(fresh, vault))).toBe('REMOTE_NOT_EMPTY')
  })
})

describe('in the middle of a rebase', () => {
  it('changes, adds and removes nothing', async () => {
    const old = bare('old.git')
    await addOrigin(vault, old)
    const next = bare('next.git')
    git(vault, 'switch', '-c', 'side')
    await commit(vault, 'mine.md', 'side')
    git(vault, 'switch', 'main')
    await commit(vault, 'mine.md', 'main')
    expect(() => git(vault, 'rebase', 'side')).toThrow()

    const refused = 'OPERATION_IN_PROGRESS'
    expect(await codeOf(changeRemoteAddress(vault, next))).toBe(refused)
    expect(await codeOf(removeRemoteInUse(vault))).toBe(refused)
    expect(git(vault, 'remote', 'get-url', 'origin')).toBe(old)

    git(vault, 'remote', 'remove', 'origin')
    expect(await codeOf(addOrigin(vault, next))).toBe(refused)
    expect(git(vault, 'remote')).toBe('')
  })
})
