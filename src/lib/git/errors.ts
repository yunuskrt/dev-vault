// Git's own text never reaches the browser: every error gets a code

import type { GitErrorCode } from '@/lib/git/types'

export class GitError extends Error {
  readonly code: GitErrorCode

  constructor(code: GitErrorCode, message: string) {
    super(message)
    this.name = 'GitError'
    this.code = code
  }
}

// A token can be the username, and a password can hold `@` or `/`
export const redactCredentials = (text: string): string =>
  text.replace(/([a-z][a-z0-9+.-]*:\/\/)(?:[^/\s:]+:\S+|[^/\s]+)@/gi, '$1***@')

const MESSAGES: Record<GitErrorCode, string> = {
  GIT_NOT_INSTALLED: 'Git is not installed. Install Git and restart DevVault.',
  NOT_A_REPOSITORY:
    'This vault is not a Git repository yet. Run `git init` inside it to start versioning your items.',
  IDENTITY_UNSET:
    'Git needs your name and email. Run `git config --global user.email "you@example.com"` and `git config --global user.name "Your Name"`.',
  INDEX_LOCKED: 'Another Git operation is in progress. Try again in a moment.',
  TIMEOUT:
    'Git took too long to respond. Check whether an operation is waiting on a password prompt.',
  AUTH_FAILED:
    'Could not authenticate with the remote. Check your Git credentials.',
  REMOTE_UNREACHABLE:
    'Could not reach the remote. Check your connection and the remote URL. The repository may have been deleted, renamed or moved.',
  OPERATION_IN_PROGRESS:
    'Your vault is in the middle of a rebase or merge. Finish it, or run `git rebase --abort` in your vault, before syncing again.',
  // Normally handled by the caller before a user sees them
  UNTRACKED_PATH: 'Git is not tracking that file yet.',
  NOTHING_TO_COMMIT:
    'There is nothing to commit — the vault has no uncommitted changes.',
  NOT_IN_CONFLICT:
    'That file is no longer in conflict, so nothing was changed.',
  ADDRESS_INVALID:
    "That isn't an address Git can use. Copy it from your Git host, for example `git@github.com:you/vault.git`.",
  REMOTE_EXISTS:
    'This vault already has a remote called `origin`. Run `git remote -v` in your vault to see it.',
  REMOTE_NOT_EMPTY:
    'That repository already has commits, so this vault could not be pushed to it. Clone it instead, or use an empty repository.',
  GIT_FAILED:
    'Git reported an error. Run `git status` in your vault for details.',
}

export const messageFor = (code: GitErrorCode): string => MESSAGES[code]

// The order matters: context/docs/git-vault-notes.md § Reading errors
const PATTERNS: ReadonlyArray<[RegExp, GitErrorCode]> = [
  [/ENOENT|command not found|spawn git/i, 'GIT_NOT_INSTALLED'],
  [/not a git repository/i, 'NOT_A_REPOSITORY'],
  // The wording differs between `git rm`, `git mv` and Git versions
  [
    /did not match any files|not under version control|pathspec .* did not match/i,
    'UNTRACKED_PATH',
  ],
  [/nothing to commit|no changes added to commit/i, 'NOTHING_TO_COMMIT'],
  [
    /please tell me who you are|empty ident|user\.(name|email)/i,
    'IDENTITY_UNSET',
  ],
  [/index\.lock/i, 'INDEX_LOCKED'],
  [/timeout|timed out/i, 'TIMEOUT'],
  [
    /rebase in progress|already a rebase-(merge|apply) directory|you are in the middle of|cherry-pick is already in progress|revert is already in progress|you have unmerged files/i,
    'OPERATION_IN_PROGRESS',
  ],
  // Login before network, or a rejected key looks like a dead connection
  [
    /authentication failed|could not read username|could not read password|permission denied \(publickey\)|invalid username or password|access denied|host key verification failed/i,
    'AUTH_FAILED',
  ],
  [
    /could not resolve host|could not resolve hostname|connection refused|network is unreachable|no route to host|failed to connect|unable to access|does not appear to be a git repository|repository not found|repository '.*' does not exist/i,
    'REMOTE_UNREACHABLE',
  ],
]

export const classifyGitError = (error: unknown): GitErrorCode => {
  const raw = error instanceof Error ? `${error.message}` : String(error)
  const hit = PATTERNS.find(([pattern]) => pattern.test(raw))
  return hit ? hit[1] : 'GIT_FAILED'
}

export const toGitError = (error: unknown): GitError => {
  if (error instanceof GitError) return error
  const code = classifyGitError(error)
  return new GitError(code, messageFor(code))
}

// One line, with credentials removed, because it goes to the server log
export const describeForLog = (error: unknown): string =>
  redactCredentials(error instanceof Error ? error.message : String(error))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
