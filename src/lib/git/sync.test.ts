import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { GitError } from '@/lib/git/errors'
import { readGitOperation } from '@/lib/git/repo-state'
import { createGitService, resetGitCaches } from '@/lib/git/simple-git-service'

// Real repositories and a bare remote: what Git does is being tested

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

type World = {
  local: string
  // Stands in for GitHub
  remote: string
  // Stands in for the other computer
  other: string
}

const temp = async (label: string): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `devvault-${label}-`))
  temporaryDirs.push(dir)
  return dir
}

// Bare, because Git refuses a push to a branch that is checked out
const makeWorld = async (): Promise<World> => {
  const base = await temp('sync')
  const local = path.join(base, 'vault')
  const remote = path.join(base, 'remote.git')
  const other = path.join(base, 'other')

  await fs.mkdir(local, { recursive: true })
  git(base, 'init', '--bare', '-b', 'main', remote)

  git(local, 'init', '-b', 'main')
  identify(local)
  await fs.mkdir(path.join(local, 'notes'), { recursive: true })
  await fs.writeFile(path.join(local, 'notes/a.md'), 'one\n', 'utf8')
  git(local, 'add', '-A')
  git(local, 'commit', '-m', 'first')
  git(local, 'remote', 'add', 'origin', remote)
  git(local, 'push', '-u', 'origin', 'main')

  git(base, 'clone', remote, other)
  identify(other)

  return { local, remote, other }
}

const pushFrom = async (
  root: string,
  file: string,
  body: string,
  message: string,
): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true })
  await fs.writeFile(path.join(root, file), body, 'utf8')
  git(root, 'add', '-A')
  git(root, 'commit', '-m', message)
  git(root, 'push')
}

const commitLocally = async (
  root: string,
  file: string,
  body: string,
  message: string,
): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true })
  await fs.writeFile(path.join(root, file), body, 'utf8')
  git(root, 'add', '-A')
  git(root, 'commit', '-m', message)
}

const read = (root: string, file: string): Promise<string> =>
  fs.readFile(path.join(root, file), 'utf8')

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

describe('sync — the §5.6 decision table', () => {
  it('pushes the first commit of a clone that was empty', async () => {
    const base = await temp('empty')
    git(base, 'init', '--bare', '-b', 'main', 'remote.git')
    git(base, 'clone', 'remote.git', 'vault')
    const vault = path.join(base, 'vault')
    identify(vault)
    await commitLocally(vault, 'notes/a.md', 'one\n', 'first')

    const service = createGitService(vault)
    // It follows `origin/main`, which isn't there yet
    expect((await service.status()).tracking).toBeNull()
    expect(await service.sync()).toEqual({ kind: 'pushed', commits: 1 })
    expect((await service.status()).tracking).toBe('origin/main')
    expect(await service.sync()).toEqual({ kind: 'up-to-date' })
  })

  it('reports up-to-date without creating a commit (verification 1)', async () => {
    const { local } = await makeWorld()
    const before = git(local, 'rev-parse', 'HEAD').trim()

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'up-to-date' })
    // Nothing to do must mean no new commit
    expect(git(local, 'rev-parse', 'HEAD').trim()).toBe(before)
  })

  it('fast-forwards when behind, and brings the file with it (verification 2)', async () => {
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/b.md', 'from the other machine\n', 'add b')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pulled', commits: 1 })
    await expect(read(local, 'notes/b.md')).resolves.toBe(
      'from the other machine\n',
    )
  })

  it('takes the ff-only path, never a merge commit', async () => {
    // A merge commit here would mean a path that can conflict
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/b.md', 'b\n', 'add b')
    await pushFrom(other, 'notes/c.md', 'c\n', 'add c')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pulled', commits: 2 })
    expect(git(local, 'log', '--merges', '--oneline').trim()).toBe('')
  })

  it('pushes when ahead, and the other clone can see it (verification 3)', async () => {
    const { local, other } = await makeWorld()
    await commitLocally(local, 'notes/local.md', 'mine\n', 'add local')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pushed', commits: 1 })

    git(other, 'pull')
    await expect(read(other, 'notes/local.md')).resolves.toBe('mine\n')
  })

  it('rebases a clean divergence into linear history (verification 4)', async () => {
    const { local, other } = await makeWorld()
    // Uneven counts, so swapping pushed and pulled would fail
    await pushFrom(other, 'notes/theirs.md', 'theirs\n', 'add theirs')
    await pushFrom(other, 'notes/theirs2.md', 'theirs again\n', 'add theirs 2')
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 2, pushed: 1 })

    // Both changes present…
    await expect(read(local, 'notes/theirs.md')).resolves.toBe('theirs\n')
    await expect(read(local, 'notes/mine.md')).resolves.toBe('mine\n')
    // …and no merge commit: `git log --graph` stays a straight line.
    expect(git(local, 'log', '--merges', '--oneline').trim()).toBe('')
    // The push half of `synced` really happened.
    expect(git(local, 'status', '-sb')).not.toContain('ahead')
  })

  it('returns no-remote rather than failing when none is configured (verification 7)', async () => {
    const root = await temp('no-remote')
    git(root, 'init', '-b', 'main')
    identify(root)
    await fs.writeFile(path.join(root, 'notes.md'), 'x\n', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'first')

    await expect(createGitService(root).sync()).resolves.toEqual({
      kind: 'no-remote',
    })
  })
})

describe('sync — first push (§5.5)', () => {
  it('sets the upstream on a branch that has never been pushed (verification 9)', async () => {
    const base = await temp('firstpush')
    const remote = path.join(base, 'remote.git')
    const local = path.join(base, 'vault')

    git(base, 'init', '--bare', '-b', 'main', remote)
    await fs.mkdir(local, { recursive: true })
    git(local, 'init', '-b', 'main')
    identify(local)
    await fs.writeFile(path.join(local, 'notes.md'), 'x\n', 'utf8')
    git(local, 'add', '-A')
    git(local, 'commit', '-m', 'first')
    // A remote exists, but the branch tracks nothing
    git(local, 'remote', 'add', 'origin', remote)

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pushed', commits: 1 })
    expect(
      git(local, 'rev-parse', '--abbrev-ref', 'main@{upstream}').trim(),
    ).toBe('origin/main')
  })

  it('does not treat a repository with no commits as something to push', async () => {
    // Without commits there is nothing to count or push
    const base = await temp('unborn')
    const remote = path.join(base, 'remote.git')
    const local = path.join(base, 'vault')

    git(base, 'init', '--bare', '-b', 'main', remote)
    await fs.mkdir(local, { recursive: true })
    git(local, 'init', '-b', 'main')
    identify(local)
    git(local, 'remote', 'add', 'origin', remote)

    await expect(createGitService(local).sync()).resolves.toEqual({
      kind: 'up-to-date',
    })
  })

  it('counts only what the remote lacks when pushing a new branch', async () => {
    // Once reported 12 commits for one: git-vault-notes.md § Sync counts
    const { local } = await makeWorld()
    git(local, 'checkout', '-b', 'scratch')
    await commitLocally(local, 'notes/new.md', 'new\n', 'add new')

    await expect(createGitService(local).sync()).resolves.toEqual({
      kind: 'pushed',
      commits: 1,
    })
  })

  it('says what to do when the vault is not on a branch', async () => {
    const { local, remote } = await makeWorld()
    git(local, 'checkout', '--detach')
    await commitLocally(local, 'notes/new.md', 'new\n', 'add new')
    const service = createGitService(local)

    await expect(service.sync()).rejects.toThrow('git switch -c <name>')

    // The advice, followed
    git(local, 'switch', '-c', 'kept')
    expect(await service.sync()).toEqual({ kind: 'pushed', commits: 1 })
    await expect(read(local, 'notes/new.md')).resolves.toBe('new\n')
    expect(git(remote, 'show', 'kept:notes/new.md')).toBe('new\n')
  })

  it('uses the remote it finds when it is not called origin', async () => {
    const base = await temp('upstream-name')
    const remote = path.join(base, 'remote.git')
    const local = path.join(base, 'vault')

    git(base, 'init', '--bare', '-b', 'main', remote)
    await fs.mkdir(local, { recursive: true })
    git(local, 'init', '-b', 'main')
    identify(local)
    await fs.writeFile(path.join(local, 'notes.md'), 'x\n', 'utf8')
    git(local, 'add', '-A')
    git(local, 'commit', '-m', 'first')
    git(local, 'remote', 'add', 'upstream', remote)

    await expect(createGitService(local).sync()).resolves.toEqual({
      kind: 'pushed',
      commits: 1,
    })
    expect(
      git(local, 'rev-parse', '--abbrev-ref', 'main@{upstream}').trim(),
    ).toBe('upstream/main')
  })
})

// Git drops commits here: git-vault-notes.md § A replaced remote
describe('sync — a remote whose history was replaced', () => {
  const remake = async (remote: string): Promise<void> => {
    await fs.rm(remote, { recursive: true, force: true })
    git(path.dirname(remote), 'init', '--bare', '-b', 'main', remote)
  }

  // As GitHub does with "Add a README" ticked
  const remakeWithReadme = async (remote: string): Promise<void> => {
    await remake(remote)
    const web = path.join(await temp('web'), 'web')
    git(path.dirname(web), 'clone', remote, web)
    identify(web)
    await commitLocally(web, 'README.md', 'hello\n', 'Initial commit')
    git(web, 'push', '-u', 'origin', 'main')
  }

  const filesOn = (remote: string, branch = 'main'): string[] =>
    git(remote, 'ls-tree', '-r', '--name-only', branch).trim().split('\n')

  it('keeps notes that were pushed before, when it was made again with a README', async () => {
    const { local, remote } = await makeWorld()
    await remakeWithReadme(remote)

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 1, pushed: 1 })
    await expect(read(local, 'notes/a.md')).resolves.toBe('one\n')
    expect(filesOn(remote)).toEqual(['README.md', 'notes/a.md'])
  })

  it('keeps the old notes, a new one and an uncommitted edit', async () => {
    const { local, remote } = await makeWorld()
    await remakeWithReadme(remote)
    await commitLocally(local, 'notes/new.md', 'new\n', 'add new')
    await fs.writeFile(path.join(local, 'notes/a.md'), 'scratch\n', 'utf8')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 1, pushed: 2 })
    await expect(read(local, 'notes/a.md')).resolves.toBe('scratch\n')
    expect(filesOn(remote)).toEqual(['README.md', 'notes/a.md', 'notes/new.md'])
  })

  it('keeps a note that another computer removed with a force push', async () => {
    const { local, remote, other } = await makeWorld()
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')
    const service = createGitService(local)
    await service.sync()
    // The other computer never saw that note
    await commitLocally(other, 'notes/theirs.md', 'theirs\n', 'add theirs')
    git(other, 'push', '--force')

    const outcome = await service.sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 1, pushed: 1 })
    await expect(read(local, 'notes/mine.md')).resolves.toBe('mine\n')
    expect(filesOn(remote)).toEqual([
      'notes/a.md',
      'notes/mine.md',
      'notes/theirs.md',
    ])
  })

  it('counts no push when another computer filled it again first', async () => {
    const { local, remote, other } = await makeWorld()
    await remakeWithReadme(remote)
    await createGitService(other).sync()
    const filled = git(remote, 'rev-parse', 'main')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pulled', commits: 2 })
    await expect(read(local, 'notes/a.md')).resolves.toBe('one\n')
    expect(git(remote, 'rev-parse', 'main')).toBe(filled)
    expect(git(local, 'rev-parse', 'HEAD')).toBe(filled)
  })

  it('pauses when the new history has another version of a note', async () => {
    const { local, remote } = await makeWorld()
    await remakeWithReadme(remote)
    const web = path.join(await temp('web'), 'web')
    git(path.dirname(web), 'clone', remote, web)
    identify(web)
    await pushFrom(web, 'notes/a.md', 'another version\n', 'add a again')
    const mine = git(local, 'rev-parse', 'HEAD').trim()

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'conflict', paths: ['notes/a.md'] })
    await expect(readGitOperation(local)).resolves.toBe('rebase')
    expect(git(remote, 'show', 'main:notes/a.md')).toBe('another version\n')

    git(local, 'rebase', '--abort')

    expect(git(local, 'rev-parse', 'HEAD').trim()).toBe(mine)
    await expect(read(local, 'notes/a.md')).resolves.toBe('one\n')
  })

  it('still removes a note that another computer deleted normally', async () => {
    const { local, other } = await makeWorld()
    git(other, 'rm', 'notes/a.md')
    git(other, 'commit', '-m', 'delete a')
    git(other, 'push')
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')

    await createGitService(local).sync()

    await expect(read(local, 'notes/a.md')).rejects.toThrow('ENOENT')
  })

  it('pushes everything to a remote that was made again, empty', async () => {
    const { local, remote } = await makeWorld()
    await remake(remote)
    const service = createGitService(local)

    expect(await service.sync()).toEqual({ kind: 'pushed', commits: 1 })
    expect(filesOn(remote)).toEqual(['notes/a.md'])
    expect(await service.sync()).toEqual({ kind: 'up-to-date' })
  })

  it('counts the old commits too, when there is a new one to push', async () => {
    const { local, remote } = await makeWorld()
    await remake(remote)
    await commitLocally(local, 'notes/new.md', 'new\n', 'add new')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pushed', commits: 2 })
    expect(filesOn(remote)).toEqual(['notes/a.md', 'notes/new.md'])
  })

  it('brings back a branch that was deleted there', async () => {
    const { local, remote, other } = await makeWorld()
    // Holds every commit, so there is none to count
    git(other, 'push', 'origin', 'main:backup')
    git(remote, 'update-ref', '-d', 'refs/heads/main')
    const service = createGitService(local)

    expect(await service.sync()).toEqual({ kind: 'up-to-date' })
    expect(filesOn(remote)).toEqual(['notes/a.md'])
    expect((await service.status()).tracking).toBe('origin/main')
  })
})

describe('sync — two remotes', () => {
  it('syncs with the one the branch follows, not with origin', async () => {
    const { local, remote, other } = await makeWorld()
    git(local, 'remote', 'rename', 'origin', 'work')
    const unused = path.join(await temp('unused'), 'unused.git')
    git(path.dirname(unused), 'init', '--bare', '-b', 'main', unused)
    git(local, 'remote', 'add', 'origin', unused)
    await pushFrom(other, 'notes/theirs.md', 'theirs\n', 'add theirs')
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 1, pushed: 1 })
    expect(git(remote, 'log', '-1', '--format=%s', 'main').trim()).toBe(
      'add mine',
    )
    expect(git(unused, 'branch', '--list').trim()).toBe('')
  })
})

describe('sync — a remote added back by hand', () => {
  it('pulls what another computer pushed meanwhile', async () => {
    const { local, remote, other } = await makeWorld()
    git(local, 'remote', 'remove', 'origin')
    git(local, 'remote', 'add', 'origin', remote)
    await pushFrom(other, 'notes/theirs.md', 'theirs\n', 'add theirs')
    const service = createGitService(local)

    expect(await service.sync()).toEqual({ kind: 'pulled', commits: 1 })
    await expect(read(local, 'notes/theirs.md')).resolves.toBe('theirs\n')
    expect((await service.status()).tracking).toBe('origin/main')
  })

  it('keeps a branch on the one it follows, also with another name', async () => {
    const { local, other } = await makeWorld()
    git(other, 'push', 'origin', 'main:trunk')
    git(local, 'fetch')
    git(local, 'branch', '--set-upstream-to=origin/trunk')
    const service = createGitService(local)

    expect(await service.sync()).toEqual({ kind: 'up-to-date' })
    expect((await service.status()).tracking).toBe('origin/trunk')
  })

  it('does not join the history of another project', async () => {
    const { local } = await makeWorld()
    const foreign = path.join(await temp('foreign'), 'foreign')
    git(path.dirname(foreign), 'init', '-b', 'main', foreign)
    identify(foreign)
    await commitLocally(foreign, 'code.js', 'x\n', 'code')
    git(local, 'remote', 'remove', 'origin')
    git(local, 'remote', 'add', 'origin', foreign)

    await expect(createGitService(local).sync()).rejects.toThrow()
    await expect(read(local, 'code.js')).rejects.toThrow('ENOENT')
  })
})

describe('sync — conflicts (verification 5)', () => {
  it('detects a stopped rebase and reports the conflicted paths', async () => {
    const { local, other } = await makeWorld()
    // The same file on both sides, so the replay cannot apply cleanly.
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    await commitLocally(local, 'notes/a.md', 'my version\n', 'my edit')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'conflict', paths: ['notes/a.md'] })
  })

  it('leaves the vault in a state the panel can describe, and abort recovers', async () => {
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    await commitLocally(local, 'notes/a.md', 'my version\n', 'my edit')
    const mine = git(local, 'rev-parse', 'HEAD').trim()

    await createGitService(local).sync()

    // The sidebar shows its paused state because of this
    await expect(readGitOperation(local)).resolves.toBe('rebase')

    git(local, 'rebase', '--abort')

    await expect(readGitOperation(local)).resolves.toBeNull()
    // Back to precisely where the user was before pressing Sync.
    expect(git(local, 'rev-parse', 'HEAD').trim()).toBe(mine)
    await expect(read(local, 'notes/a.md')).resolves.toBe('my version\n')
  })

  it('reports a conflict when the rebase succeeds but the autostash cannot reapply', async () => {
    // Git exits 0 here: context/docs/git-vault-notes.md § Autostash
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')
    // Uncommitted, to the same file the incoming commit rewrote.
    await fs.writeFile(path.join(local, 'notes/a.md'), 'my scratch\n', 'utf8')

    const outcome = await createGitService(local).sync()

    expect(outcome.kind).toBe('conflict')
    expect(await readGitOperation(local)).toBeNull()
  })

  it('reports a conflict when a fast-forward’s autostash cannot reapply', async () => {
    // The merge can't conflict, but restoring the edit can, and Git exits 0
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    await fs.writeFile(path.join(local, 'notes/a.md'), 'my scratch\n', 'utf8')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'conflict', paths: ['notes/a.md'] })
    // The stash is the only clean copy of the user's edit
    expect(git(local, 'stash', 'list')).toContain('autostash')
  })

  it('reports the conflict again when Sync is pressed over an unmerged tree', async () => {
    // Git refuses this pull without starting a rebase
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    // First, because a later `git add -A` would mark the conflict as resolved
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')
    await fs.writeFile(path.join(local, 'notes/a.md'), 'my scratch\n', 'utf8')

    const service = createGitService(local)
    // The rebase works, but restoring the edit doesn't
    expect((await service.sync()).kind).toBe('conflict')
    expect(await readGitOperation(local)).toBeNull()

    // So the next Sync has something to pull
    await pushFrom(other, 'notes/b.md', 'more\n', 'add b')

    const outcome = await service.sync()

    expect(outcome).toEqual({ kind: 'conflict', paths: ['notes/a.md'] })
  })

  it('refuses to sync again while suspended, with advice rather than Git’s', async () => {
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/a.md', 'their version\n', 'their edit')
    await commitLocally(local, 'notes/a.md', 'my version\n', 'my edit')

    const service = createGitService(local)
    await service.sync()

    const error = await service.sync().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(GitError)
    expect((error as GitError).code).toBe('OPERATION_IN_PROGRESS')
    expect((error as GitError).message).toContain('git rebase --abort')
  })
})

describe('sync — uncommitted work (verification 6)', () => {
  it('restores uncommitted edits after a fast-forward pull', async () => {
    // A fast-forward ignores `--autostash`: git-vault-notes.md § Autostash
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/b.md', 'from them\n', 'add b')
    await fs.writeFile(
      path.join(local, 'notes/a.md'),
      'work in progress\n',
      'utf8',
    )

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'pulled', commits: 1 })
    // The pull landed…
    await expect(read(local, 'notes/b.md')).resolves.toBe('from them\n')
    // …and the uncommitted edit is still there, not stashed away or discarded.
    await expect(read(local, 'notes/a.md')).resolves.toBe('work in progress\n')
    expect(git(local, 'stash', 'list').trim()).toBe('')
  })

  it('restores uncommitted edits across a rebase', async () => {
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/theirs.md', 'theirs\n', 'add theirs')
    await commitLocally(local, 'notes/mine.md', 'mine\n', 'add mine')
    await fs.writeFile(path.join(local, 'notes/a.md'), 'scratch\n', 'utf8')

    const outcome = await createGitService(local).sync()

    expect(outcome).toEqual({ kind: 'synced', pulled: 1, pushed: 1 })
    await expect(read(local, 'notes/a.md')).resolves.toBe('scratch\n')
    expect(git(local, 'stash', 'list').trim()).toBe('')
  })
})

describe('sync — unreachable remotes (verification 8)', () => {
  it('maps a dead remote to a message about the remote, not a Git dump', async () => {
    const local = await temp('dead-remote')
    git(local, 'init', '-b', 'main')
    identify(local)
    await fs.writeFile(path.join(local, 'notes.md'), 'x\n', 'utf8')
    git(local, 'add', '-A')
    git(local, 'commit', '-m', 'first')
    git(
      local,
      'remote',
      'add',
      'origin',
      path.join(local, 'does-not-exist.git'),
    )

    const error = await createGitService(local)
      .sync()
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(GitError)
    expect((error as GitError).code).toBe('REMOTE_UNREACHABLE')
  })

  it('never lets a credential in the remote URL reach the message', async () => {
    // Git prints the address with its token, and the browser shows the message
    const local = await temp('token-remote')
    git(local, 'init', '-b', 'main')
    identify(local)
    await fs.writeFile(path.join(local, 'notes.md'), 'x\n', 'utf8')
    git(local, 'add', '-A')
    git(local, 'commit', '-m', 'first')
    git(
      local,
      'remote',
      'add',
      'origin',
      'https://ghp_secrettokenvalue@nonexistent.invalid/user/vault.git',
    )

    const error = await createGitService(local)
      .sync()
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(GitError)
    expect((error as GitError).message).not.toContain('ghp_secrettokenvalue')
    expect((error as GitError).message).not.toContain('nonexistent.invalid')
  })
})

describe('sync — serialization (verification 10)', () => {
  it('does not collide with a concurrent write on .git/index.lock', async () => {
    // Without the shared queue, one of them would fail on Git's lock
    const { local, other } = await makeWorld()
    await pushFrom(other, 'notes/b.md', 'theirs\n', 'add b')
    await fs.writeFile(path.join(local, 'notes/new.md'), 'new\n', 'utf8')

    const service = createGitService(local)
    const results = await Promise.allSettled([
      service.sync(),
      service.stage(['notes/new.md']),
      service.status(),
    ])

    expect(results.map((r) => r.status)).toEqual([
      'fulfilled',
      'fulfilled',
      'fulfilled',
    ])
    await expect(
      fs.access(path.join(local, '.git/index.lock')),
    ).rejects.toThrow()
  })
})

describe('remotes', () => {
  it('lists configured remotes and reports none as empty', async () => {
    const { local } = await makeWorld()
    await expect(createGitService(local).remotes()).resolves.toEqual(['origin'])

    const bare = await temp('bare-remote')
    git(bare, 'init', '-b', 'main')
    await expect(createGitService(bare).remotes()).resolves.toEqual([])
  })
})
