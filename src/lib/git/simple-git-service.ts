import 'server-only'

import { simpleGit, type SimpleGit } from 'simple-git'

import { checkoutFlagFor, stageFor } from '@/lib/git/conflict-sides'
import { GitError, messageFor, toGitError } from '@/lib/git/errors'
import {
  assertIndexUnlocked,
  enqueueGitWrite,
  resetGitQueue,
} from '@/lib/git/queue'
import { readGitOperation } from '@/lib/git/repo-state'
import type {
  ConflictSide,
  ConflictSides,
  ContinueOutcome,
  GitCommit,
  GitOperation,
  GitService,
  GitStatus,
  SyncOutcome,
} from '@/lib/git/types'

// A login prompt on a remote must never hang a request forever
const BLOCK_TIMEOUT_MS = 20_000

// Why on our own process: context/docs/git-vault-notes.md § Environment
process.env.GIT_TERMINAL_PROMPT = '0'
process.env.GIT_EDITOR = 'true'
// Why: context/docs/git-vault-notes.md § Index lock
process.env.GIT_OPTIONAL_LOCKS = '0'
// Why not LC_MESSAGES: context/docs/git-vault-notes.md § Language
process.env.LANGUAGE = 'en'

// simple-git drops every other Git variable before it starts Git
const ALLOWED_ENVIRONMENT = [
  'GIT_TERMINAL_PROMPT',
  'GIT_EDITOR',
  'GIT_OPTIONAL_LOCKS',
  'GIT_SSH',
  'GIT_SSH_COMMAND',
  'GIT_SSH_VARIANT',
  'GIT_ASKPASS',
  'SSH_ASKPASS',
  'GIT_PROXY_COMMAND',
  'GIT_SSL_CAINFO',
  'GIT_SSL_CAPATH',
  'GIT_SSL_CERT',
  'GIT_SSL_KEY',
  'GIT_CONFIG_GLOBAL',
  'GIT_AUTHOR_NAME',
  'GIT_AUTHOR_EMAIL',
  'GIT_COMMITTER_NAME',
  'GIT_COMMITTER_EMAIL',
]

const instances = new Map<string, SimpleGit>()

export const openGit = (root: string, blockTimeoutMs: number): SimpleGit =>
  simpleGit({
    baseDir: root,
    timeout: { block: blockTimeoutMs },
    config: [],
    allowEnvironment: ALLOWED_ENVIRONMENT,
    allowConfig: ['merge.autoStash'],
  })

export const gitFor = (root: string): SimpleGit => {
  const existing = instances.get(root)
  if (existing) return existing

  const git = openGit(root, BLOCK_TIMEOUT_MS)
  instances.set(root, git)
  return git
}

// Only this is cached: a repository or identity can appear while we run
let gitInstalled: Promise<boolean> | undefined

export const isGitInstalled = (root: string): Promise<boolean> => {
  gitInstalled ??= gitFor(root)
    .raw(['--version'])
    .then(() => true)
    .catch(() => false)

  return gitInstalled
}

// For tests
export const resetGitCaches = (): void => {
  gitInstalled = undefined
  instances.clear()
  resetGitQueue()
}

// Or a `*`, `?` or `[` in a file name would match other files
const literalPath = (path: string): string => `:(literal)${path}`

export const createGitService = (root: string): GitService => {
  const git = gitFor(root)

  // Every command that changes the index goes through here, or they collide
  const write = <T>(task: () => Promise<T>): Promise<T> =>
    enqueueGitWrite(root, async () => {
      await assertIndexUnlocked(root)

      try {
        return await task()
      } catch (error) {
        throw toGitError(error)
      }
    })

  const isMissing = async (ref: string): Promise<boolean> =>
    !(await git.raw(['rev-parse', '--verify', '--quiet', ref])).trim()

  const readStatus = async (): Promise<GitStatus> => {
    try {
      const raw = await git.status()
      const isEven = raw.ahead === 0 && raw.behind === 0
      // Set, but not there: context/docs/git-vault-notes.md § Sync counts
      const tracking =
        raw.tracking && isEven && (await isMissing('@{upstream}'))
          ? null
          : (raw.tracking ?? null)

      return {
        branch: raw.current ?? '',
        tracking,
        ahead: raw.ahead,
        behind: raw.behind,
        staged: raw.staged,
        modified: raw.modified,
        created: raw.created,
        deleted: raw.deleted,
        conflicted: raw.conflicted,
        untracked: raw.not_added,
        // The engine types both as optional, but a rename always has them
        renamed: raw.renamed.map((rename) => ({
          from: rename.from,
          to: rename.to,
        })),
        isClean: raw.isClean(),
      }
    } catch (error) {
      throw toGitError(error)
    }
  }

  // Runs outside the queue: context/docs/git-vault-notes.md § Index lock
  const conflictedPaths = async (): Promise<string[]> => {
    try {
      const raw = await git.raw(['ls-files', '--unmerged', '-z'])

      return [
        ...new Set(
          raw
            .split('\0')
            .filter(Boolean)
            .map((entry) => entry.slice(entry.indexOf('\t') + 1)),
        ),
      ]
    } catch (error) {
      throw toGitError(error)
    }
  }

  // Only reads, so it runs outside the queue too
  const ignoredPaths = async (paths: string[]): Promise<string[]> => {
    if (paths.length === 0) return []

    try {
      const raw = await git.raw(['check-ignore', '--', ...paths])
      return raw.split('\n').filter(Boolean)
    } catch (error) {
      throw toGitError(error)
    }
  }

  const listRemotes = async (): Promise<string[]> => {
    try {
      return (await git.getRemotes(false)).map((remote) => remote.name)
    } catch (error) {
      throw toGitError(error)
    }
  }

  // Why the fallback: context/docs/git-vault-notes.md § Sync counts
  const countAhead = async (
    branch: string,
    remote: string,
    upstream: string,
  ): Promise<number> => {
    const count = async (args: string[]): Promise<number> =>
      Number.parseInt((await git.raw(args)).trim(), 10)

    try {
      return await count(['rev-list', '--count', branch, `^${upstream}`])
    } catch {
      try {
        return await count([
          'rev-list',
          '--count',
          branch,
          '--not',
          `--remotes=${remote}`,
        ])
      } catch {
        // No commits on the branch yet
        return 0
      }
    }
  }

  // The one the branch follows, which need not be `origin`
  const remoteToSync = async (remotes: string[]): Promise<string> => {
    const branch = (await git.raw(['symbolic-ref', '--quiet', 'HEAD'])).trim()
    const followed = branch
      ? await git.raw([
          'for-each-ref',
          '--format=%(upstream:remotename)',
          branch,
        ])
      : ''

    return (
      [followed.trim(), 'origin'].find((name) => remotes.includes(name)) ??
      remotes[0]
    )
  }

  // Git can exit 0 here: context/docs/git-vault-notes.md § Autostash
  const conflictsInWorkingTree = async (): Promise<SyncOutcome | null> => {
    const after = await readStatus()

    return after.conflicted.length > 0
      ? { kind: 'conflict', paths: after.conflicted }
      : null
  }

  // Why Git didn't finish, when no file is in conflict
  const refusalOf = async (
    operation: GitOperation,
    failure: unknown,
  ): Promise<GitError> => {
    const changes = await git.raw([
      'status',
      '--porcelain',
      '--untracked-files=no',
    ])

    // Keep mine can leave nothing to commit. Only a rebase drops that itself
    if (
      changes === '' &&
      (operation === 'cherry-pick' || operation === 'revert')
    ) {
      return new GitError(
        'OPERATION_IN_PROGRESS',
        `Nothing is left of this ${operation}. Run \`git ${operation} --skip\` in your vault to end it.`,
      )
    }

    if (failure !== null) return toGitError(failure)

    return new GitError(
      'OPERATION_IN_PROGRESS',
      'Git stopped before the end. If you edited a file after choosing a version, run `git add` on it in your vault and try again.',
    )
  }

  // One queued unit: a commit in between would make the decision wrong
  const sync = (): Promise<SyncOutcome> =>
    write(async () => {
      // Git would refuse too, but without saying how to get out
      const suspended = await readGitOperation(root)
      if (suspended) {
        throw new GitError(
          'OPERATION_IN_PROGRESS',
          messageFor('OPERATION_IN_PROGRESS'),
        )
      }

      const remotes = await listRemotes()
      if (remotes.length === 0) return { kind: 'no-remote' }

      const remote = await remoteToSync(remotes)

      // Why prune: context/docs/git-vault-notes.md § A replaced remote
      await git.fetch(['--prune', remote])

      const status = await readStatus()

      // Not on the remote, so the push has to set the upstream branch
      if (!status.tracking) {
        // `simple-git` calls a detached HEAD `HEAD`
        if (!status.branch || status.branch === 'HEAD') {
          throw new GitError(
            'GIT_FAILED',
            'Your vault is not on a branch (detached HEAD). Run `git switch -c <name>` in your vault, which keeps every commit, then sync again.',
          )
        }

        const upstream = `${remote}/${status.branch}`
        const commits = await countAhead(status.branch, remote, upstream)
        // Other branches there can hold every commit, but not this branch
        const hasToPush =
          commits > 0 ||
          (!(await isMissing('HEAD')) && (await isMissing(upstream)))
        if (!hasToPush) return { kind: 'up-to-date' }

        await git.push(['-u', remote, status.branch])
        return commits > 0
          ? { kind: 'pushed', commits }
          : { kind: 'up-to-date' }
      }

      const { ahead, behind, tracking } = status

      if (ahead === 0 && behind === 0) return { kind: 'up-to-date' }

      // A fast-forward ignores `--autostash`: git-vault-notes.md § Autostash
      if (behind > 0 && ahead === 0) {
        await git.raw([
          '-c',
          'merge.autoStash=true',
          'merge',
          '--ff-only',
          tracking,
        ])
        return (
          (await conflictsInWorkingTree()) ?? {
            kind: 'pulled',
            commits: behind,
          }
        )
      }

      if (ahead > 0 && behind === 0) {
        await git.push()
        return { kind: 'pushed', commits: ahead }
      }

      // Rebase, not merge: one person's notes read best as a straight history
      try {
        // Never `pull --rebase`: git-vault-notes.md § A replaced remote
        await git.raw(['rebase', '--no-fork-point', '--autostash', tracking])
      } catch (error) {
        const [operation, after] = await Promise.all([
          readGitOperation(root),
          readStatus(),
        ])

        // A leftover conflict makes the pull refuse without starting a rebase
        if (operation === 'rebase' || after.conflicted.length > 0) {
          return { kind: 'conflict', paths: after.conflicted }
        }

        throw toGitError(error)
      }

      // A rebase that worked can still leave conflicts, so don't push yet
      const stalled = await conflictsInWorkingTree()
      if (stalled) return stalled

      // The rebase leaves out commits that the remote already has
      const { ahead: left } = await readStatus()
      if (left === 0) return { kind: 'pulled', commits: behind }

      await git.push()
      return { kind: 'synced', pulled: behind, pushed: left }
    })

  return {
    status: readStatus,

    conflictedPaths,

    ignoredPaths,

    remotes: listRemotes,

    async log({ limit }: { limit?: number } = {}): Promise<GitCommit[]> {
      try {
        const result = await git.log({
          // `%cI` is ISO 8601, which Git's default format is not
          format: { hash: '%H', message: '%s', author: '%an', date: '%cI' },
          ...(limit === undefined ? {} : { maxCount: limit }),
        })

        return result.all.map((commit) => ({
          hash: commit.hash,
          message: commit.message,
          author: commit.author,
          date: commit.date,
        }))
      } catch (error) {
        // A repository without commits is normal, but `git log` fails on it
        if (
          /does not have any commits|bad default revision/i.test(
            error instanceof Error ? error.message : '',
          )
        ) {
          return []
        }

        throw toGitError(error)
      }
    },

    async isInLastCommit(path: string): Promise<boolean> {
      try {
        return (await git.raw(['ls-tree', 'HEAD', '--', path])) !== ''
      } catch (error) {
        // Normal before the first commit
        if (/not a valid object name/i.test(String(error))) return false
        throw toGitError(error)
      }
    },

    async hasChanges(path: string): Promise<boolean> {
      try {
        const raw = await git.raw([
          'status',
          '--porcelain',
          '--',
          literalPath(path),
        ])
        return raw !== ''
      } catch (error) {
        throw toGitError(error)
      }
    },

    // Never `git add -A`: the repository may hold files that aren't ours
    stage(paths: string[]): Promise<void> {
      return write(async () => {
        if (paths.length === 0) return
        await git.add(paths.map(literalPath))
      })
    },

    commit(message: string): Promise<{ hash: string }> {
      return write(async () => {
        const result = await git.commit(message)

        // simple-git doesn't throw when there was nothing to commit
        if (!result.commit) {
          throw new GitError(
            'NOTHING_TO_COMMIT',
            messageFor('NOTHING_TO_COMMIT'),
          )
        }

        return { hash: result.commit }
      })
    },

    // Throws away uncommitted edits
    discard(paths: string[]): Promise<void> {
      return write(async () => {
        if (paths.length === 0) return
        await git.checkout(['--', ...paths.map(literalPath)])
      })
    },

    remove(paths: string[]): Promise<void> {
      return write(async () => {
        if (paths.length === 0) return
        await git.rm(paths.map(literalPath))
      })
    },

    move(from: string, to: string): Promise<void> {
      return write(async () => {
        await git.mv(from, to)
      })
    },

    async fileAtRevision(path: string, hash: string): Promise<string> {
      try {
        // Takes no lock, so it isn't queued
        return await git.show([`${hash}:${path}`])
      } catch (error) {
        throw toGitError(error)
      }
    },

    sync,

    // Reads the state inside the queue: a stale one could pick the wrong side
    resolve(path: string, side: ConflictSide): Promise<void> {
      return write(async () => {
        // On any other file this checkout throws away uncommitted edits
        if (!(await conflictedPaths()).includes(path)) {
          throw new GitError('NOT_IN_CONFLICT', messageFor('NOT_IN_CONFLICT'))
        }

        const operation = await readGitOperation(root)

        await git.raw([
          'checkout',
          checkoutFlagFor(operation, side),
          '--',
          literalPath(path),
        ])
        await git.add([literalPath(path)])
      })
    },

    // A side can be missing, for example when one computer deleted the file
    async readConflictSides(path: string): Promise<ConflictSides> {
      try {
        const operation = await readGitOperation(root)

        const read = async (side: ConflictSide): Promise<string> => {
          try {
            return await git.show([`:${stageFor(operation, side)}:${path}`])
          } catch {
            return ''
          }
        }

        const [mine, theirs] = await Promise.all([read('mine'), read('theirs')])
        return { mine, theirs }
      } catch (error) {
        throw toGitError(error)
      }
    },

    continueOperation(): Promise<ContinueOutcome> {
      return write(async () => {
        const operation = await readGitOperation(root)

        // Git's own message here is written for someone in a terminal
        const { conflicted } = await readStatus()
        if (conflicted.length > 0) {
          throw new GitError(
            'OPERATION_IN_PROGRESS',
            `${conflicted.length === 1 ? 'One file is' : `${conflicted.length} files are`} still in conflict. Resolve everything before finishing.`,
          )
        }

        if (operation === null) {
          // Normal after a failed autostash restore: the files are just staged
          return { kind: 'nothing-to-continue' }
        }

        let failure: unknown = null
        try {
          if (operation === 'merge') {
            // A merge ends with a commit. `--no-edit` keeps Git's message
            await git.raw(['commit', '--no-edit'])
          } else {
            // Opens no editor, because GIT_EDITOR is set at the top of the file
            await git.raw([operation, '--continue'])
          }
        } catch (error) {
          failure = error
        }

        // New ones, also when Git exits 0: git-vault-notes.md § Autostash
        if (await conflictsInWorkingTree()) {
          return { kind: 'conflict', operation }
        }

        // A refusal can look like success: git-vault-notes.md § Reading errors
        if ((await readGitOperation(root)) !== null) {
          throw await refusalOf(operation, failure)
        }
        if (failure !== null) throw failure

        return { kind: 'continued', operation }
      })
    },

    abortOperation(): Promise<GitOperation | null> {
      return write(async () => {
        const operation = await readGitOperation(root)
        if (operation === null) return null

        await git.raw([operation, '--abort'])
        return operation
      })
    },
  }
}

// Also outside a repository, where only the user's own settings count
export const hasIdentity = async (folder: string): Promise<boolean> => {
  const git = gitFor(folder)

  const [name, email] = await Promise.all([
    git.getConfig('user.name').catch(() => null),
    git.getConfig('user.email').catch(() => null),
  ])

  return Boolean(name?.value?.trim() && email?.value?.trim())
}

export const checkRepository = async (
  root: string,
): Promise<{ isRepo: boolean; hasIdentity: boolean }> => {
  const git = gitFor(root)

  const isRepo = await git.checkIsRepo().catch(() => false)

  return { isRepo, hasIdentity: isRepo && (await hasIdentity(root)) }
}
