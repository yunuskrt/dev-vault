import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GitError } from '@/lib/git/errors'
import { readGitOperation } from '@/lib/git/repo-state'
import { createGitService, resetGitCaches } from '@/lib/git/simple-git-service'

// Each test reads the file back from disk: a label would hide a wrong side

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const identify = (root: string): void => {
  git(root, 'config', 'user.name', 'Vault Tester')
  git(root, 'config', 'user.email', 'tester@example.com')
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
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true })
  await fs.writeFile(path.join(root, file), body, 'utf8')
}

const read = (root: string, file: string): Promise<string> =>
  fs.readFile(path.join(root, file), 'utf8')

const NOTE = 'notes/shared.md'
const SECOND = 'notes/second.md'

// Text that makes a mixed-up side easy to see
const MINE = 'THIS-COMPUTER\n'
const THEIRS = 'OTHER-COMPUTER\n'

type World = { local: string; remote: string; other: string }

const makeWorld = async (): Promise<World> => {
  const base = await temp('conflicts')
  const local = path.join(base, 'vault')
  const remote = path.join(base, 'remote.git')
  const other = path.join(base, 'other')

  await fs.mkdir(local, { recursive: true })
  git(base, 'init', '--bare', '-b', 'main', remote)

  git(local, 'init', '-b', 'main')
  identify(local)
  await write(local, NOTE, 'base\n')
  git(local, 'add', '-A')
  git(local, 'commit', '-m', 'first')
  git(local, 'remote', 'add', 'origin', remote)
  git(local, 'push', '-u', 'origin', 'main')

  git(base, 'clone', remote, other)
  identify(other)

  return { local, remote, other }
}

const pushFromOther = async (world: World, body: string): Promise<void> => {
  await write(world.other, NOTE, body)
  git(world.other, 'add', '-A')
  git(world.other, 'commit', '-m', 'other computer edit')
  git(world.other, 'push')
}

// Both computers changed the same file, then this one syncs
const makeRebaseConflict = async (): Promise<World> => {
  const world = await makeWorld()

  await pushFromOther(world, THEIRS)
  await write(world.local, NOTE, MINE)
  git(world.local, 'commit', '-am', 'this computer edit')

  const outcome = await createGitService(world.local).sync()
  expect(outcome.kind).toBe('conflict')
  expect(await readGitOperation(world.local)).toBe('rebase')

  return world
}

// The other computer changed both notes. Here only the first is committed
const makeSecondConflict = async (): Promise<World> => {
  const world = await makeWorld()
  await write(world.local, SECOND, 'base\n')
  git(world.local, 'add', '-A')
  git(world.local, 'commit', '-m', 'second note')
  git(world.local, 'push')
  git(world.other, 'pull')

  await write(world.other, SECOND, THEIRS)
  await pushFromOther(world, THEIRS)

  await write(world.local, NOTE, MINE)
  git(world.local, 'commit', '-am', 'edit the first note')
  await write(world.local, SECOND, MINE)

  return world
}

// DevVault never runs `git merge`, but the user can
const makeMergeConflict = async (): Promise<World> => {
  const world = await makeWorld()

  git(world.local, 'checkout', '-b', 'side')
  await write(world.local, NOTE, THEIRS)
  git(world.local, 'commit', '-am', 'side edit')
  git(world.local, 'checkout', 'main')
  await write(world.local, NOTE, MINE)
  git(world.local, 'commit', '-am', 'main edit')

  try {
    git(world.local, 'merge', 'side')
  } catch {
    // Expected: the merge stops on the conflict.
  }

  expect(await readGitOperation(world.local)).toBe('merge')
  return world
}

// Git exits 0 here and leaves no marker: git-vault-notes.md § Autostash
const makeAutostashConflict = async (): Promise<World> => {
  const world = await makeWorld()

  await pushFromOther(world, THEIRS)
  await write(world.local, NOTE, MINE) // uncommitted — gets autostashed

  const outcome = await createGitService(world.local).sync()
  expect(outcome.kind).toBe('conflict')
  expect(await readGitOperation(world.local)).toBeNull()

  return world
}

beforeEach(() => {
  resetGitCaches()
})

afterEach(async () => {
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('resolve — the side that is kept is the side the user asked for', () => {
  it('keeps this computer’s version during a rebase (verification 3)', async () => {
    // Passing `--ours` straight through would delete this computer's version
    const world = await makeRebaseConflict()

    await createGitService(world.local).resolve(NOTE, 'mine')

    expect(await read(world.local, NOTE)).toBe(MINE)
  })

  it('keeps the other computer’s version during a rebase', async () => {
    const world = await makeRebaseConflict()

    await createGitService(world.local).resolve(NOTE, 'theirs')

    expect(await read(world.local, NOTE)).toBe(THEIRS)
  })

  it('keeps this computer’s version during a merge', async () => {
    const world = await makeMergeConflict()

    await createGitService(world.local).resolve(NOTE, 'mine')

    expect(await read(world.local, NOTE)).toBe(MINE)
  })

  it('keeps the other computer’s version during a merge', async () => {
    const world = await makeMergeConflict()

    await createGitService(world.local).resolve(NOTE, 'theirs')

    expect(await read(world.local, NOTE)).toBe(THEIRS)
  })

  it('keeps the uncommitted edit when an autostash restore conflicted', async () => {
    // No marker, but the sides are swapped as in a rebase
    const world = await makeAutostashConflict()

    await createGitService(world.local).resolve(NOTE, 'mine')

    expect(await read(world.local, NOTE)).toBe(MINE)
  })

  it('keeps the pulled version when an autostash restore conflicted', async () => {
    const world = await makeAutostashConflict()

    await createGitService(world.local).resolve(NOTE, 'theirs')

    expect(await read(world.local, NOTE)).toBe(THEIRS)
  })

  it('stages the file, so it stops counting as conflicted', async () => {
    const world = await makeRebaseConflict()
    const service = createGitService(world.local)

    await service.resolve(NOTE, 'mine')

    // Without `git add` the file stays unmerged and the rebase can't go on
    expect((await service.status()).conflicted).toEqual([])
  })
})

describe('conflictedPaths', () => {
  it('lists each unmerged path exactly once', async () => {
    // Git prints one line per stage, so the same file comes up several times
    const world = await makeRebaseConflict()

    expect(await createGitService(world.local).conflictedPaths()).toEqual([
      NOTE,
    ])
  })

  it('is empty on a clean repository', async () => {
    const world = await makeWorld()

    expect(await createGitService(world.local).conflictedPaths()).toEqual([])
  })

  it('agrees with status().conflicted', async () => {
    // The sidebar reads one and the check before a save reads the other
    const world = await makeRebaseConflict()
    const service = createGitService(world.local)

    expect(await service.conflictedPaths()).toEqual(
      (await service.status()).conflicted,
    )
  })

  it('does not write the index, and so never takes the lock', async () => {
    // A command that rewrites `.git/index` takes `.git/index.lock` to do it
    const world = await makeWorld()
    const index = path.join(world.local, '.git', 'index')
    const service = createGitService(world.local)

    const mtime = async (): Promise<number> => (await fs.stat(index)).mtimeMs

    // Touch every tracked file so the index is stale and Git wants to refresh.
    const stale = async (): Promise<void> => {
      const now = new Date()
      await fs.utimes(path.join(world.local, NOTE), now, now)
      await new Promise((resolve) => setTimeout(resolve, 1_100))
    }

    await stale()
    const before = await mtime()
    await service.conflictedPaths()
    expect(await mtime()).toBe(before)

    await service.status()
    expect(await mtime()).toBe(before)

    // Plain Git does write it, so the checks above prove something
    execFileSync('git', ['status'], {
      cwd: world.local,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '1' },
    })
    expect(await mtime()).not.toBe(before)
  }, 15_000)
})

describe('readConflictSides', () => {
  it('labels both sides by meaning during a rebase', async () => {
    const world = await makeRebaseConflict()

    const sides = await createGitService(world.local).readConflictSides(NOTE)

    expect(sides.mine).toBe(MINE)
    expect(sides.theirs).toBe(THEIRS)
  })

  it('labels both sides by meaning during a merge', async () => {
    const world = await makeMergeConflict()

    const sides = await createGitService(world.local).readConflictSides(NOTE)

    expect(sides.mine).toBe(MINE)
    expect(sides.theirs).toBe(THEIRS)
  })

  it('returns empty strings for a path with no conflict stages', async () => {
    // A file that merged cleanly has no stage 2 or 3
    const world = await makeRebaseConflict()

    const sides = await createGitService(world.local).readConflictSides(
      'notes/absent.md',
    )

    expect(sides).toEqual({ mine: '', theirs: '' })
  })
})

describe('continueOperation', () => {
  it('refuses while anything is still conflicted', async () => {
    const world = await makeRebaseConflict()

    await expect(
      createGitService(world.local).continueOperation(),
    ).rejects.toThrow(/still in conflict/)
  })

  it('finishes a rebase once everything is resolved', async () => {
    const world = await makeRebaseConflict()
    const service = createGitService(world.local)

    await service.resolve(NOTE, 'mine')
    const outcome = await service.continueOperation()

    expect(outcome).toEqual({ kind: 'continued', operation: 'rebase' })
    // The rebase is over: no marker, back on a real branch, content kept.
    expect(await readGitOperation(world.local)).toBeNull()
    expect(git(world.local, 'rev-parse', '--abbrev-ref', 'HEAD').trim()).toBe(
      'main',
    )
    expect(await read(world.local, NOTE)).toBe(MINE)
  })

  it('finishes a merge with a commit rather than a --continue', async () => {
    const world = await makeMergeConflict()
    const service = createGitService(world.local)

    await service.resolve(NOTE, 'mine')
    const outcome = await service.continueOperation()

    expect(outcome).toEqual({ kind: 'continued', operation: 'merge' })
    expect(await readGitOperation(world.local)).toBeNull()
    // Two parents prove that the merge was finished
    expect(
      git(world.local, 'rev-list', '--parents', '-n', '1', 'HEAD')
        .trim()
        .split(' '),
    ).toHaveLength(3)
  })

  it('stops again when the next commit conflicts too', async () => {
    const world = await makeSecondConflict()
    git(world.local, 'commit', '-am', 'edit the second note')
    const service = createGitService(world.local)
    expect(await service.sync()).toEqual({ kind: 'conflict', paths: [NOTE] })

    await service.resolve(NOTE, 'mine')
    expect(await service.continueOperation()).toEqual({
      kind: 'conflict',
      operation: 'rebase',
    })
    expect(await service.conflictedPaths()).toEqual([SECOND])
    expect(await readGitOperation(world.local)).toBe('rebase')

    // Nothing of the second commit is left, so Git drops it
    await service.resolve(SECOND, 'theirs')
    expect(await service.continueOperation()).toEqual({
      kind: 'continued',
      operation: 'rebase',
    })
    expect(await read(world.local, NOTE)).toBe(MINE)
    expect(await read(world.local, SECOND)).toBe(THEIRS)
  })

  it('reports a conflict of the uncommitted edit that comes back last', async () => {
    // Git exits 0 here: git-vault-notes.md § Autostash
    const world = await makeSecondConflict()
    const service = createGitService(world.local)
    expect(await service.sync()).toEqual({ kind: 'conflict', paths: [NOTE] })

    await service.resolve(NOTE, 'mine')
    expect(await service.continueOperation()).toEqual({
      kind: 'conflict',
      operation: 'rebase',
    })
    expect(await service.conflictedPaths()).toEqual([SECOND])
    expect(await readGitOperation(world.local)).toBeNull()

    await service.resolve(SECOND, 'mine')
    expect(await service.continueOperation()).toEqual({
      kind: 'nothing-to-continue',
    })
    expect(await read(world.local, SECOND)).toBe(MINE)
  })

  it('still fails when Git stops for another reason', async () => {
    const world = await makeRebaseConflict()
    const service = createGitService(world.local)
    await service.resolve(NOTE, 'mine')
    // Saved in an editor after the choice, so Git has changes to lose
    await write(world.local, NOTE, 'typed later\n')

    await expect(service.continueOperation()).rejects.toThrow(/git add/)
    expect(await readGitOperation(world.local)).toBe('rebase')
    expect(await read(world.local, NOTE)).toBe('typed later\n')
  })

  it('keeps the message of a real error', async () => {
    const world = await makeRebaseConflict()
    const service = createGitService(world.local)
    await service.resolve(NOTE, 'mine')
    git(world.local, 'config', 'user.name', '')

    await expect(service.continueOperation()).rejects.toMatchObject({
      code: 'IDENTITY_UNSET',
    })
  })

  it.each(['cherry-pick', 'revert'] as const)(
    'says how to end a %s that has nothing left',
    async (operation) => {
      const { local } = await makeWorld()
      await write(local, NOTE, THEIRS)
      git(local, 'commit', '-am', 'first edit')
      const first = git(local, 'rev-parse', 'HEAD').trim()
      if (operation === 'cherry-pick') git(local, 'reset', '--hard', 'HEAD~1')
      await write(local, NOTE, MINE)
      git(local, 'commit', '-am', 'second edit')
      expect(() => git(local, operation, '--no-edit', first)).toThrow()

      const service = createGitService(local)
      await service.resolve(NOTE, 'mine')
      await expect(service.continueOperation()).rejects.toThrow(
        `Run \`git ${operation} --skip\``,
      )

      // The advice works, and loses nothing
      git(local, operation, '--skip')
      expect(await readGitOperation(local)).toBeNull()
      expect(await read(local, NOTE)).toBe(MINE)
    },
  )

  it('reports nothing-to-continue after an autostash restore', async () => {
    // Not an error: the files are staged and ready for Commit
    const world = await makeAutostashConflict()
    const service = createGitService(world.local)

    await service.resolve(NOTE, 'mine')

    expect(await service.continueOperation()).toEqual({
      kind: 'nothing-to-continue',
    })
  })
})

describe('abortOperation', () => {
  it('returns the vault to its pre-sync state with local commits intact (verification 5)', async () => {
    const world = await makeWorld()

    await pushFromOther(world, THEIRS)
    await write(world.local, NOTE, MINE)
    git(world.local, 'commit', '-am', 'this computer edit')

    const before = git(world.local, 'rev-parse', 'HEAD').trim()
    const messageBefore = git(world.local, 'log', '-1', '--format=%s').trim()

    await createGitService(world.local).sync()
    const aborted = await createGitService(world.local).abortOperation()

    expect(aborted).toBe('rebase')
    // Exactly where it started: same commit, same content, nothing suspended.
    expect(git(world.local, 'rev-parse', 'HEAD').trim()).toBe(before)
    expect(git(world.local, 'log', '-1', '--format=%s').trim()).toBe(
      messageBefore,
    )
    expect(await read(world.local, NOTE)).toBe(MINE)
    expect(await readGitOperation(world.local)).toBeNull()
  })

  it('aborts a merge too', async () => {
    const world = await makeMergeConflict()

    expect(await createGitService(world.local).abortOperation()).toBe('merge')
    expect(await readGitOperation(world.local)).toBeNull()
    expect(await read(world.local, NOTE)).toBe(MINE)
  })

  it('returns null when nothing is in progress', async () => {
    // An abort here could only undo the user's own edits
    const world = await makeAutostashConflict()

    expect(await createGitService(world.local).abortOperation()).toBeNull()
  })

  it('does not throw on a clean repository', async () => {
    const world = await makeWorld()

    expect(await createGitService(world.local).abortOperation()).toBeNull()
  })
})

describe('the spawn environment', () => {
  it('sets GIT_EDITOR itself rather than inheriting one', async () => {
    // Cleared before the import, or the developer's own GIT_EDITOR hides a bug
    const original = process.env.GIT_EDITOR
    delete process.env.GIT_EDITOR
    vi.resetModules()

    try {
      await import('@/lib/git/simple-git-service')
      expect(process.env.GIT_EDITOR).toBe('true')
    } finally {
      if (original === undefined) delete process.env.GIT_EDITOR
      else process.env.GIT_EDITOR = original
      vi.resetModules()
    }
  })

  it('sets GIT_TERMINAL_PROMPT so a credential prompt cannot hang a request', async () => {
    const original = process.env.GIT_TERMINAL_PROMPT
    delete process.env.GIT_TERMINAL_PROMPT
    vi.resetModules()

    try {
      await import('@/lib/git/simple-git-service')
      expect(process.env.GIT_TERMINAL_PROMPT).toBe('0')
    } finally {
      if (original === undefined) delete process.env.GIT_TERMINAL_PROMPT
      else process.env.GIT_TERMINAL_PROMPT = original
      vi.resetModules()
    }
  })
})

describe('resolve — only a file that is in conflict', () => {
  const OTHER = 'notes/other.md'

  // One file in conflict, and one with an edit that isn't committed
  const makeWithEdit = async (): Promise<string> => {
    const { local } = await makeMergeConflict()
    await write(local, OTHER, 'staged\n')
    git(local, 'add', OTHER)
    await write(local, OTHER, 'not committed\n')
    return local
  }

  it.each([OTHER, '.', 'notes', 'notes/../notes/other.md', 'notes/gone.md'])(
    'refuses `%s` and changes nothing',
    async (target) => {
      const root = await makeWithEdit()
      const conflicted = await read(root, NOTE)
      const status = git(root, 'status', '--porcelain')

      for (const side of ['mine', 'theirs'] as const) {
        await expect(
          createGitService(root).resolve(target, side),
        ).rejects.toMatchObject({ code: 'NOT_IN_CONFLICT' })
      }

      expect(await read(root, OTHER)).toBe('not committed\n')
      expect(await read(root, NOTE)).toBe(conflicted)
      expect(git(root, 'status', '--porcelain')).toBe(status)
    },
  )

  it('refuses the second of two answers for one file', async () => {
    const { local } = await makeMergeConflict()
    const service = createGitService(local)

    const results = await Promise.allSettled([
      service.resolve(NOTE, 'mine'),
      service.resolve(NOTE, 'theirs'),
    ])

    expect(results.map((result) => result.status)).toEqual([
      'fulfilled',
      'rejected',
    ])
    expect(await read(local, NOTE)).toBe(MINE)
  })

  it('leaves files alone that the name matches as a pattern', async () => {
    const { local } = await makeWorld()
    const named = 'notes/[ab].md'
    const matched = 'notes/a.md'

    await write(local, named, 'base\n')
    await write(local, matched, 'base\n')
    git(local, 'add', '-A')
    git(local, 'commit', '-m', 'two files')
    git(local, 'checkout', '-b', 'side')
    await write(local, named, THEIRS)
    git(local, 'commit', '-am', 'side edit')
    git(local, 'checkout', 'main')
    await write(local, named, MINE)
    git(local, 'commit', '-am', 'main edit')
    expect(() => git(local, 'merge', 'side')).toThrow()
    await write(local, matched, 'not committed\n')

    await createGitService(local).resolve(named, 'theirs')

    expect(await read(local, named)).toBe(THEIRS)
    expect(await read(local, matched)).toBe('not committed\n')
    expect(git(local, 'diff', '--name-only').trim()).toBe(matched)
  })
})

describe('safety', () => {
  it('classifies a resolve on a non-repository rather than leaking stderr', async () => {
    const bare = await temp('not-a-repo')

    await expect(
      createGitService(bare).resolve('notes/a.md', 'mine'),
    ).rejects.toThrow(GitError)
  })
})
