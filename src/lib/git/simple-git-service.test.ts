import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  checkRepository,
  createGitService,
  isGitInstalled,
  resetGitCaches,
} from '@/lib/git/simple-git-service'

// Real repositories: environment, output and errors all come from Git

const temporaryDirs: string[] = []

// Git reports normal progress on stderr, which would fill the test output
const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeRepo = async (
  options: { identity?: boolean } = {},
): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-git-'))
  temporaryDirs.push(root)

  git(root, 'init', '-b', 'main')
  // Set locally, so the machine's own identity doesn't matter
  if (options.identity !== false) {
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
  }

  return root
}

const write = async (
  root: string,
  file: string,
  body: string,
): Promise<void> => {
  await fs.writeFile(path.join(root, file), body, 'utf8')
}

const commitAll = (root: string, message: string): void => {
  git(root, 'add', '-A')
  git(root, 'commit', '-m', message)
}

beforeEach(() => {
  // Cached for the process, so it would decide every later test
  resetGitCaches()
})

afterEach(async () => {
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('isGitInstalled', () => {
  it('finds the git binary', async () => {
    const root = await makeRepo()

    expect(await isGitInstalled(root)).toBe(true)
  })

  it('still finds it when the environment carries GIT_EDITOR', async () => {
    // Guards against "Git missing" when the user exports GIT_EDITOR
    const root = await makeRepo()
    const previous = process.env.GIT_EDITOR
    process.env.GIT_EDITOR = 'true'

    try {
      expect(await isGitInstalled(root)).toBe(true)
    } finally {
      if (previous === undefined) delete process.env.GIT_EDITOR
      else process.env.GIT_EDITOR = previous
    }
  })

  it('sets GIT_TERMINAL_PROMPT so a remote cannot block on a hidden prompt', async () => {
    await makeRepo()

    expect(process.env.GIT_TERMINAL_PROMPT).toBe('0')
  })
})

describe('checkRepository', () => {
  it('reports a plain directory as not a repository', async () => {
    // The normal state of a seeded vault
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-plain-'))
    temporaryDirs.push(root)

    expect(await checkRepository(root)).toEqual({
      isRepo: false,
      hasIdentity: false,
    })
  })

  it('reports a configured repository as ready', async () => {
    expect(await checkRepository(await makeRepo())).toEqual({
      isRepo: true,
      hasIdentity: true,
    })
  })

  it('reports a repository whose identity is blank as lacking one', async () => {
    // An empty value is more common than a missing one, and fails the same way
    const root = await makeRepo()
    git(root, 'config', 'user.email', '')

    expect(await checkRepository(root)).toEqual({
      isRepo: true,
      hasIdentity: false,
    })
  })
})

describe('status', () => {
  it('maps a fresh repository: branch, no upstream, every file untracked', async () => {
    const root = await makeRepo()
    await write(root, 'a.md', 'a')
    await write(root, 'b.md', 'b')

    const status = await createGitService(root).status()

    expect(status.branch).toBe('main')
    expect(status.tracking).toBeNull()
    expect(status.isClean).toBe(false)
    // Without this list, the state would count zero files
    expect(status.untracked.sort()).toEqual(['a.md', 'b.md'])
    expect(status.staged).toEqual([])
    expect(status.ahead).toBe(0)
    expect(status.behind).toBe(0)
  })

  it('maps a committed repository as clean', async () => {
    const root = await makeRepo()
    await write(root, 'a.md', 'a')
    commitAll(root, 'first')

    const status = await createGitService(root).status()

    expect(status.isClean).toBe(true)
    expect(status.untracked).toEqual([])
    expect(status.modified).toEqual([])
  })

  it('separates staged, modified and untracked work', async () => {
    const root = await makeRepo()
    await write(root, 'tracked.md', 'one')
    commitAll(root, 'first')

    await write(root, 'staged.md', 'new')
    git(root, 'add', 'staged.md')
    await write(root, 'tracked.md', 'two')
    await write(root, 'loose.md', 'new')

    const status = await createGitService(root).status()

    expect(status.staged).toContain('staged.md')
    expect(status.modified).toContain('tracked.md')
    expect(status.untracked).toContain('loose.md')
    expect(status.isClean).toBe(false)
  })

  it('counts ahead and behind against a real upstream', async () => {
    // A bare repository is a real remote without a network
    const remote = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-remote-'))
    temporaryDirs.push(remote)
    execFileSync('git', ['init', '--bare', '-b', 'main', remote], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    const root = await makeRepo()
    await write(root, 'a.md', 'a')
    commitAll(root, 'first')
    git(root, 'remote', 'add', 'origin', remote)
    git(root, 'push', '-u', 'origin', 'main')

    const service = createGitService(root)
    const synced = await service.status()
    expect(synced.tracking).toBe('origin/main')
    expect([synced.ahead, synced.behind]).toEqual([0, 0])

    await write(root, 'b.md', 'b')
    commitAll(root, 'second')

    const ahead = await service.status()
    expect([ahead.ahead, ahead.behind]).toEqual([1, 0])
  })

  it('reports conflicted paths during a merge', async () => {
    const root = await makeRepo()
    await write(root, 'a.md', 'base\n')
    commitAll(root, 'base')

    git(root, 'checkout', '-b', 'other')
    await write(root, 'a.md', 'other side\n')
    commitAll(root, 'other')

    git(root, 'checkout', 'main')
    await write(root, 'a.md', 'main side\n')
    commitAll(root, 'main')

    // Expected to exit non-zero: that is what a conflict is.
    try {
      git(root, 'merge', 'other')
    } catch {
      // The conflict is what this test needs
    }

    const status = await createGitService(root).status()

    expect(status.conflicted).toEqual(['a.md'])
    expect(status.isClean).toBe(false)
  })
})

describe('log', () => {
  it('returns an empty list for a repository with no commits', async () => {
    // `git log` fails here, but a new vault is not an error
    const root = await makeRepo()
    await write(root, 'a.md', 'a')

    expect(await createGitService(root).log()).toEqual([])
  })

  it('returns commits newest first, in the shape the panel needs', async () => {
    const root = await makeRepo()
    await write(root, 'a.md', 'a')
    commitAll(root, 'first')
    await write(root, 'a.md', 'aa')
    commitAll(root, 'second')

    const commits = await createGitService(root).log()

    expect(commits.map((c) => c.message)).toEqual(['second', 'first'])
    expect(commits[0].author).toBe('Vault Tester')
    expect(commits[0].hash).toMatch(/^[0-9a-f]{40}$/)
    // simple-git's own date format is not ISO, and `new Date()` can't read it
    expect(commits[0].date).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(Number.isNaN(Date.parse(commits[0].date))).toBe(false)
  })

  it('honours the limit, which is how the panel asks for just the last one', async () => {
    const root = await makeRepo()
    for (const message of ['first', 'second', 'third']) {
      await write(root, 'a.md', message)
      commitAll(root, message)
    }

    const commits = await createGitService(root).log({ limit: 1 })

    expect(commits).toHaveLength(1)
    expect(commits[0].message).toBe('third')
  })

  it('follows a path across a rename', async () => {
    const root = await makeRepo()
    await write(root, 'old.md', 'a')
    commitAll(root, 'create')
    git(root, 'mv', 'old.md', 'new.md')
    commitAll(root, 'rename')
    // Shows that the path filter works, and that history crosses the rename
    await write(root, 'unrelated.md', 'x')
    commitAll(root, 'unrelated')

    const commits = await createGitService(root).log({ path: 'new.md' })

    expect(commits.map((c) => c.message)).toEqual(['rename', 'create'])
  })

  it('reports only the commits touching the given path', async () => {
    const root = await makeRepo()
    await write(root, 'a.md', 'a')
    commitAll(root, 'touches a')
    await write(root, 'b.md', 'b')
    commitAll(root, 'touches b')

    const commits = await createGitService(root).log({ path: 'a.md' })

    expect(commits.map((c) => c.message)).toEqual(['touches a'])
  })
})

describe('ignoredPaths', () => {
  it('names only the paths that Git would leave out', async () => {
    const root = await makeRepo()
    await write(root, '.gitignore', '*.log\nprivate/\n')

    // None of them has to exist, so it can be asked before a save
    expect(
      await createGitService(root).ignoredPaths([
        'files/a.txt',
        'files/a.log',
        'private/b.txt',
      ]),
    ).toEqual(['files/a.log', 'private/b.txt'])
  })

  it('is empty when nothing is ignored or asked about', async () => {
    const service = createGitService(await makeRepo())

    expect(await service.ignoredPaths(['a.txt'])).toEqual([])
    expect(await service.ignoredPaths([])).toEqual([])
  })

  it('leaves out a file that is already tracked', async () => {
    const root = await makeRepo()
    await write(root, 'kept.log', 'x')
    commitAll(root, 'baseline')
    await write(root, '.gitignore', '*.log\n')

    expect(await createGitService(root).ignoredPaths(['kept.log'])).toEqual([])
  })

  it('works while another program holds the lock', async () => {
    const root = await makeRepo()
    await write(root, '.gitignore', '*.log\n')
    await write(root, '.git/index.lock', '')

    expect(await createGitService(root).ignoredPaths(['a.log'])).toEqual([
      'a.log',
    ])
  })
})

describe('interface completeness', () => {
  it('implements every declared method', async () => {
    // A method that did nothing would look like success to its caller
    const service = createGitService(await makeRepo())

    const methods: (keyof typeof service)[] = [
      'status',
      'conflictedPaths',
      'ignoredPaths',
      'log',
      'stage',
      'commit',
      'remotes',
      'sync',
      'fileAtRevision',
      'discard',
      'resolve',
      'readConflictSides',
      'continueOperation',
      'abortOperation',
      'remove',
      'move',
    ]

    for (const method of methods) {
      expect(typeof service[method]).toBe('function')
    }
  })
})
