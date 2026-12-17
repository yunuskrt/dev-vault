import { describe, expect, it } from 'vitest'

import {
  GitError,
  classifyGitError,
  describeForLog,
  messageFor,
  redactCredentials,
  toGitError,
} from '@/lib/git/errors'
import type { GitErrorCode } from '@/lib/git/types'

const ALL_CODES: GitErrorCode[] = [
  'GIT_NOT_INSTALLED',
  'NOT_A_REPOSITORY',
  'IDENTITY_UNSET',
  'INDEX_LOCKED',
  'TIMEOUT',
  'AUTH_FAILED',
  'REMOTE_UNREACHABLE',
  'OPERATION_IN_PROGRESS',
  'NOT_IN_CONFLICT',
  'ADDRESS_INVALID',
  'REMOTE_EXISTS',
  'REMOTE_NOT_EMPTY',
  'GIT_FAILED',
]

describe('redactCredentials', () => {
  // A miss here would write a live token to the server log

  it('redacts a token carried as the username', () => {
    // No colon, so a rule for `user:password` alone would miss it
    expect(
      redactCredentials(
        "fatal: could not read from 'https://ghp_SECRET@github.com/me/vault.git'",
      ),
    ).toBe("fatal: could not read from 'https://***@github.com/me/vault.git'")
  })

  it('redacts a user:password pair', () => {
    expect(redactCredentials('https://user:tok_abc@gitlab.com/x.git')).toBe(
      'https://***@gitlab.com/x.git',
    )
  })

  it.each([
    ['https://me:p@ss@host.com/x.git', 'https://***@host.com/x.git'],
    ['https://me:p/a@ss@host.com/x.git', 'https://***@host.com/x.git'],
    ['https://tok@en@host.com/x.git', 'https://***@host.com/x.git'],
  ])('redacts all of a password with an odd character: %s', (url, expected) => {
    expect(redactCredentials(`fatal: '${url}' is gone`)).toBe(
      `fatal: '${expected}' is gone`,
    )
  })

  it('leaves the host and path intact so the message still says which remote', () => {
    const out = redactCredentials('https://u:p@github.com/me/vault.git')

    expect(out).toContain('github.com/me/vault.git')
    expect(out).not.toContain('u:p')
  })

  it('redacts every occurrence, not just the first', () => {
    expect(
      redactCredentials('https://a:b@x.com/1.git and https://c:d@y.com/2.git'),
    ).toBe('https://***@x.com/1.git and https://***@y.com/2.git')
  })

  it('leaves an scp-style remote alone, having no userinfo to redact', () => {
    // No secret in this form, so it must stay readable
    expect(redactCredentials('git@github.com:me/vault.git')).toBe(
      'git@github.com:me/vault.git',
    )
  })

  it('leaves ordinary text and credential-free URLs untouched', () => {
    expect(redactCredentials('fatal: not a git repository')).toBe(
      'fatal: not a git repository',
    )
    expect(redactCredentials('https://github.com/me/vault.git')).toBe(
      'https://github.com/me/vault.git',
    )
  })
})

describe('classifyGitError', () => {
  // Real Git output: simple-git passes on the text and no error code

  it.each([
    ['spawn git ENOENT', 'GIT_NOT_INSTALLED'],
    [
      'fatal: not a git repository (or any of the parent directories): .git',
      'NOT_A_REPOSITORY',
    ],
    ['*** Please tell me who you are.', 'IDENTITY_UNSET'],
    [
      "fatal: Unable to create '/v/.git/index.lock': File exists.",
      'INDEX_LOCKED',
    ],
    ['block timeout reached', 'TIMEOUT'],
    [
      "fatal: Authentication failed for 'https://github.com/me/vault.git/'",
      'AUTH_FAILED',
    ],
    ["fatal: could not read Username for 'https://github.com'", 'AUTH_FAILED'],
    // `git rm` and `git mv` word this differently
    ["fatal: pathspec 'notes/a.md' did not match any files", 'UNTRACKED_PATH'],
    [
      'fatal: not under version control, source=notes/a.md, destination=notes/b.md',
      'UNTRACKED_PATH',
    ],
    [
      'error: the following file has no staged changes\nnothing to commit, working tree clean',
      'NOTHING_TO_COMMIT',
    ],
    [
      "fatal: unable to access 'https://github.com/me/vault.git/': Could not resolve host: github.com",
      'REMOTE_UNREACHABLE',
    ],
    [
      'ssh: Could not resolve hostname github.com: nodename nor servname provided',
      'REMOTE_UNREACHABLE',
    ],
    [
      "fatal: '/tmp/gone.git' does not appear to be a git repository",
      'REMOTE_UNREACHABLE',
    ],
    ["fatal: repository '/tmp/gone.git' does not exist", 'REMOTE_UNREACHABLE'],
    [
      "fatal: repository 'https://git.example.com/gone.git/' not found",
      'REMOTE_UNREACHABLE',
    ],
    [
      'Host key verification failed.\nfatal: Could not read from remote repository.',
      'AUTH_FAILED',
    ],
    [
      'fatal: unable to access: Failed to connect to github.com port 443: Connection refused',
      'REMOTE_UNREACHABLE',
    ],
    [
      'fatal: It seems that there is already a rebase-merge directory',
      'OPERATION_IN_PROGRESS',
    ],
    [
      'error: could not commit. You have unmerged files.',
      'OPERATION_IN_PROGRESS',
    ],
  ] as const)('maps %j', (message, expected) => {
    expect(classifyGitError(new Error(message))).toBe(expected)
  })

  it('classifies a rejected credential as auth, not as an unreachable remote', () => {
    // Holds both texts, so it fails if the network pattern is tried first
    expect(
      classifyGitError(
        new Error(
          "fatal: unable to access 'https://github.com/me/vault.git/': The requested URL returned error: 403\nfatal: Authentication failed for 'https://github.com/me/vault.git/'",
        ),
      ),
    ).toBe('AUTH_FAILED')

    // The same overlap from the SSH side.
    expect(
      classifyGitError(
        new Error(
          'git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.',
        ),
      ),
    ).toBe('AUTH_FAILED')
  })

  it('classifies a missing repository before an unmatched pathspec', () => {
    // Holds both texts: the missing repository is the real problem
    expect(
      classifyGitError(
        new Error(
          "fatal: not a git repository (or any of the parent directories): .git\nfatal: pathspec 'a.md' did not match any files",
        ),
      ),
    ).toBe('NOT_A_REPOSITORY')
  })

  it('falls back to a generic code rather than guessing', () => {
    // An unknown error must never show Git's own text
    expect(classifyGitError(new Error('something nobody predicted'))).toBe(
      'GIT_FAILED',
    )
  })

  it('handles a throw that is not an Error at all', () => {
    expect(classifyGitError('git: command not found')).toBe('GIT_NOT_INSTALLED')
    expect(classifyGitError(undefined)).toBe('GIT_FAILED')
  })
})

describe('messageFor', () => {
  it('gives every code a message that names an action', () => {
    for (const code of ALL_CODES) {
      const message = messageFor(code)

      expect(message, code).toBeTruthy()
      // Each message has to say what to do about it
      expect(message, code).toMatch(/[.!]$/)
    }
  })

  it('never leaks a path, a stack frame or raw stderr', () => {
    for (const code of ALL_CODES) {
      const message = messageFor(code)

      expect(message, code).not.toMatch(
        /\bat \w+ \(|node_modules|\.git\/|fatal:/,
      )
    }
  })

  it('tells the user the exact command for the two setup failures', () => {
    // New users see these, so the command has to be ready to copy
    expect(messageFor('IDENTITY_UNSET')).toContain(
      'git config --global user.email',
    )
    expect(messageFor('NOT_A_REPOSITORY')).toContain('git init')
  })
})

describe('toGitError', () => {
  it('converts an engine failure into a coded error with a safe message', () => {
    const error = toGitError(
      new Error("fatal: Authentication failed for 'https://tok@github.com/x'"),
    )

    expect(error).toBeInstanceOf(GitError)
    expect(error.code).toBe('AUTH_FAILED')
    expect(error.message).toBe(messageFor('AUTH_FAILED'))
    // The whole point: the token in the original never reaches the message.
    expect(error.message).not.toContain('tok')
  })

  it('passes an already-classified error straight through', () => {
    // Or a second pass would turn its own message into GIT_FAILED
    const original = new GitError('INDEX_LOCKED', messageFor('INDEX_LOCKED'))

    expect(toGitError(original)).toBe(original)
  })
})

describe('describeForLog', () => {
  it('redacts credentials before anything reaches the server log', () => {
    expect(
      describeForLog(
        new Error('remote: https://u:tok@github.com/x.git denied'),
      ),
    ).not.toContain('tok')
  })

  it('flattens multi-line stderr into one line so it does not read like a crash', () => {
    expect(
      describeForLog(new Error('fatal: one\n  fatal: two\n\n  fatal: three')),
    ).toBe('fatal: one fatal: two fatal: three')
  })
})
