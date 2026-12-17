// Nothing here may import simple-git, so the engine stays replaceable

export type GitStatus = {
  branch: string
  // For example `origin/main`. Null when it was never pushed
  tracking: string | null
  ahead: number
  behind: number
  staged: string[]
  modified: string[]
  created: string[]
  deleted: string[]
  conflicted: string[]
  untracked: string[]
  // A renamed file is in none of the other lists
  renamed: { from: string; to: string }[]
  isClean: boolean
}

// `date` is ISO 8601
export type GitCommit = {
  hash: string
  message: string
  author: string
  date: string
}

export type SyncOutcome =
  | { kind: 'up-to-date' }
  | { kind: 'pulled'; commits: number }
  | { kind: 'pushed'; commits: number }
  | { kind: 'synced'; pulled: number; pushed: number }
  | { kind: 'conflict'; paths: string[] }
  | { kind: 'no-remote' }

// The user can start a cherry-pick or revert in a terminal
export type GitOperation = 'rebase' | 'merge' | 'cherry-pick' | 'revert'

// Not Git's own flag: context/docs/git-vault-notes.md § Conflict sides
export type ConflictSide = 'mine' | 'theirs'

export type ConflictSides = {
  mine: string
  theirs: string
}

// `nothing-to-continue` is normal after a failed autostash restore
export type ContinueOutcome =
  | { kind: 'continued'; operation: GitOperation }
  // The next commit, or the uncommitted edit that comes back last
  | { kind: 'conflict'; operation: GitOperation }
  | { kind: 'nothing-to-continue' }

// The implementation queues the writes; callers don't
export interface GitService {
  status(): Promise<GitStatus>
  // Cheap enough for every save. See git-vault-notes.md § Index lock
  conflictedPaths(): Promise<string[]>
  // Those that Git's ignore rules hide, except files it already tracks
  ignoredPaths(paths: string[]): Promise<string[]>
  log(opts?: { limit?: number }): Promise<GitCommit[]>
  isInLastCommit(path: string): Promise<boolean>
  hasChanges(path: string): Promise<boolean>
  stage(paths: string[]): Promise<void>
  commit(message: string): Promise<{ hash: string }>
  // Tells "no remote" apart from "never pushed", which `status()` can't
  remotes(): Promise<string[]>
  // Fetches and compares first, never a blind `git pull`
  sync(): Promise<SyncOutcome>
  fileAtRevision(path: string, hash: string): Promise<string>
  discard(paths: string[]): Promise<void>
  // Takes the meaning, because only the Git layer knows which stage is mine
  resolve(path: string, side: ConflictSide): Promise<void>
  readConflictSides(path: string): Promise<ConflictSides>
  // Refuses while any file is still in conflict
  continueOperation(): Promise<ContinueOutcome>
  // Null when nothing is in progress: an abort would undo the user's edits
  abortOperation(): Promise<GitOperation | null>
  // Throws `UNTRACKED_PATH` for a file that Git doesn't track
  remove(paths: string[]): Promise<void>
  // Keeps the history across a rename. Throws `UNTRACKED_PATH` like `remove`
  move(from: string, to: string): Promise<void>
}

// Not exceptions, because the sidebar shows each of these states
export type GitStatusResult =
  | {
      ok: true
      status: GitStatus
      lastCommit: GitCommit | null
      // True even when the branch was never pushed, so Sync can be offered
      hasRemote: boolean
      operation: GitOperation | null
    }
  | { ok: false; code: GitErrorCode; message: string }

export type GitErrorCode =
  | 'GIT_NOT_INSTALLED'
  | 'NOT_A_REPOSITORY'
  | 'IDENTITY_UNSET'
  | 'INDEX_LOCKED'
  | 'TIMEOUT'
  | 'AUTH_FAILED'
  | 'REMOTE_UNREACHABLE'
  // Every write is refused until it is finished or aborted
  | 'OPERATION_IN_PROGRESS'
  // Normal for a file the user added by hand
  | 'UNTRACKED_PATH'
  | 'NOTHING_TO_COMMIT'
  // The list on the page was out of date
  | 'NOT_IN_CONFLICT'
  | 'ADDRESS_INVALID'
  | 'REMOTE_EXISTS'
  // It holds another history, so Sync would mix the two
  | 'REMOTE_NOT_EMPTY'
  | 'GIT_FAILED'
