import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Output } from '@/cli/output'
import { runCli } from '@/cli/program'
import { readTextFile } from '@/lib/filesystem/read-write'
import { toShownPath } from '@/lib/filesystem/paths'
import { messageFor } from '@/lib/git/errors'
import { resetGitCaches } from '@/lib/git/simple-git-service'

// Real repositories and a bare remote: what Git does is being tested

// No saved logins of this computer: an address can't sign in by itself
const gitConfig = ({ autocrlf }: { autocrlf: boolean }): string =>
  `[user]\n  name = Vault Tester\n  email = t@example.com\n[credential]\n  helper =\n[core]\n  autocrlf = ${autocrlf}\n`

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

const write = async (file: string, contents: string): Promise<void> => {
  await fs.mkdir(path.dirname(at(file)), { recursive: true })
  await fs.writeFile(at(file), contents, 'utf8')
}

const read = (file: string): Promise<string> => fs.readFile(at(file), 'utf8')

const exists = (file: string): Promise<boolean> =>
  fs.access(at(file)).then(
    () => true,
    () => false,
  )

// A vault in sync with its remote, and a clone for the other computer
const makeWorld = async (): Promise<void> => {
  git(base, 'init', '--bare', '-b', 'main', 'remote.git')
  await write('vault/notes/hello.md', 'hello\n')
  git(at('vault'), 'init', '-b', 'main')
  git(at('vault'), 'add', '-A')
  git(at('vault'), 'commit', '-m', 'A vault')
  git(at('vault'), 'remote', 'add', 'origin', at('remote.git'))
  git(at('vault'), 'push', '-u', 'origin', 'main')
  git(base, 'clone', 'remote.git', 'other')
}

const pushFromOther = async (file: string, contents: string) => {
  await write(`other/${file}`, contents)
  git(at('other'), 'add', '-A')
  git(at('other'), 'commit', '-m', `Other: ${file}`)
  git(at('other'), 'push')
}

const remoteLog = (): string[] =>
  git(at('remote.git'), 'log', '--format=%s', 'main').split('\n')

const run = async (args: string[] = []) => {
  const lines: string[] = []
  const output: Output = {
    info: (text) => lines.push(text),
    success: (text) => lines.push(`✓ ${text}`),
    warning: (text) => lines.push(`! ${text}`),
    error: (text) => lines.push(`✗ ${text}`),
  }
  const code = await runCli(['sync', ...args], { ask: null, output })
  return { code, lines, text: lines.join('\n') }
}

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-sync-cli-')),
  )
  await write('gitconfig', gitConfig({ autocrlf: false }))
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  vi.stubEnv('DEVVAULT_PATH', at('vault'))
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('devvault sync', () => {
  it("commits DevVault's changes and pushes them", async () => {
    await makeWorld()
    await write('vault/notes/new.md', 'new\n')

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines).toEqual([
      `Vault: ${toShownPath(at('vault'))}, from DEVVAULT_PATH`,
      '✓ Committed 1 file.',
      '✓ Pushed 1 commit.',
    ])
    expect(remoteLog()).toEqual(['Update vault: 1 file', 'A vault'])
    expect(git(at('vault'), 'status', '--porcelain')).toBe('')
  })

  it("pulls the other computer's commit", async () => {
    await makeWorld()
    await pushFromOther('notes/theirs.md', 'theirs\n')

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines.slice(1)).toEqual(['✓ Pulled 1 commit.'])
    expect(await read('vault/notes/theirs.md')).toBe('theirs\n')
  })

  // The default of Git for Windows
  it('works when Git checks files out with CRLF', async () => {
    await makeWorld()
    await pushFromOther('notes/theirs.md', 'theirs\n')
    await write('gitconfig', gitConfig({ autocrlf: true }))

    expect((await run()).code).toBe(0)
    expect(await read('vault/notes/theirs.md')).toBe('theirs\r\n')
    expect(await readTextFile(at('vault'), 'notes/theirs.md')).toBe('theirs\n')

    // The app writes LF, so the file changes its line ends as well
    await write('vault/notes/theirs.md', 'theirs\nmine\n')

    expect((await run()).lines.slice(1)).toEqual([
      '✓ Committed 1 file.',
      '✓ Pushed 1 commit.',
    ])
    expect(git(at('vault'), 'status', '--porcelain')).toBe('')
    expect(
      execFileSync('git', ['show', 'main:notes/theirs.md'], {
        cwd: at('remote.git'),
        encoding: 'utf8',
      }),
    ).toBe('theirs\nmine\n')
  })

  it('pulls and pushes at once', async () => {
    await makeWorld()
    await pushFromOther('notes/theirs.md', 'theirs\n')
    await write('vault/notes/mine.md', 'mine\n')

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines.slice(1)).toEqual([
      '✓ Committed 1 file.',
      '✓ Pulled 1 commit and pushed 1 commit.',
    ])
    expect(remoteLog()).toEqual([
      'Update vault: 1 file',
      'Other: notes/theirs.md',
      'A vault',
    ])
  })

  it('says when there is nothing to do', async () => {
    await makeWorld()

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines.slice(1)).toEqual(['✓ Already up to date.'])
  })

  it('commits with the message given', async () => {
    await makeWorld()
    await write('vault/notes/new.md', 'new\n')

    expect((await run(['-m', 'Notes from the train'])).code).toBe(0)

    expect(remoteLog()[0]).toBe('Notes from the train')
  })

  it('refuses an empty message, and changes nothing', async () => {
    await makeWorld()
    await write('vault/notes/new.md', 'new\n')

    const { code, lines } = await run(['--message', ' '])

    expect(code).toBe(1)
    expect(lines).toEqual([
      '✗ The commit message is empty. Leave out -m for the usual one.',
    ])
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? notes/new.md')
  })

  it('still syncs when there is nothing to commit', async () => {
    await makeWorld()
    git(at('vault'), 'commit', '--allow-empty', '-m', 'By hand')

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines.slice(1)).toEqual(['✓ Pushed 1 commit.'])
  })

  it("leaves the user's own files out of the commit", async () => {
    await makeWorld()
    await write('vault/notes/new.md', 'new\n')
    await write('vault/scratch.txt', 'mine alone\n')

    const { code, lines } = await run()

    expect(code).toBe(0)
    expect(lines).toContain('✓ Committed 1 file.')
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? scratch.txt')
    expect(git(at('remote.git'), 'ls-tree', '-r', '--name-only', 'main')).toBe(
      'notes/hello.md\nnotes/new.md',
    )
  })

  it('stops on a conflict, lists the files and loses neither side', async () => {
    await makeWorld()
    await pushFromOther('notes/hello.md', 'theirs\n')
    await write('vault/notes/hello.md', 'mine\n')
    const remoteHead = git(at('remote.git'), 'rev-parse', 'main')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines.slice(1)).toEqual([
      '✓ Committed 1 file.',
      '✗ Sync stopped: 1 file changed on both sides.',
      '  notes/hello.md',
      'Resolve them in DevVault or with Git, then run `devvault sync` again.',
    ])
    const inConflict = await read('vault/notes/hello.md')
    expect(inConflict).toContain('mine')
    expect(inConflict).toContain('theirs')
    expect(git(at('remote.git'), 'rev-parse', 'main')).toBe(remoteHead)
  })

  it('refuses while a rebase is paused, and commits nothing', async () => {
    await makeWorld()
    await pushFromOther('notes/hello.md', 'theirs\n')
    await write('vault/notes/hello.md', 'mine\n')
    await run()
    await write('vault/notes/later.md', 'later\n')
    const head = git(at('vault'), 'rev-parse', 'HEAD')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines.slice(1)).toEqual([
      '✗ Your vault is in the middle of a rebase. Resolve it in DevVault, or run `git rebase --abort` in the vault, then run `devvault sync` again.',
    ])
    expect(git(at('vault'), 'rev-parse', 'HEAD')).toBe(head)
    expect(git(at('vault'), 'status', '--porcelain')).toContain(
      '?? notes/later.md',
    )
  })

  it('names the right command for a paused merge', async () => {
    await makeWorld()
    await pushFromOther('notes/hello.md', 'theirs\n')
    await write('vault/notes/hello.md', 'mine\n')
    git(at('vault'), 'commit', '-am', 'Mine')
    git(at('vault'), 'fetch')
    // Git exits with 1 when the merge stops on the conflict
    expect(() => git(at('vault'), 'merge', 'origin/main')).toThrow()
    await write('vault/notes/later.md', 'later\n')
    const head = git(at('vault'), 'rev-parse', 'HEAD')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines.slice(1)).toEqual([
      '✗ Your vault is in the middle of a merge. Resolve it in DevVault, or run `git merge --abort` in the vault, then run `devvault sync` again.',
    ])
    expect(git(at('vault'), 'rev-parse', 'HEAD')).toBe(head)
  })

  it('commits without a remote, then says how to add one', async () => {
    await write('vault/notes/new.md', 'new\n')
    git(at('vault'), 'init', '-b', 'main')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines.slice(1)).toEqual([
      '✓ Committed 1 file.',
      '✗ This vault has no remote, so nothing was synced. Add one in DevVault under Settings, or with `git remote add origin <address>` in the vault.',
    ])
    expect(git(at('vault'), 'log', '--format=%s')).toBe('Update vault: 1 file')
  })

  it('refuses a folder that is not a repository, and changes nothing', async () => {
    await write('vault/notes/new.md', 'new\n')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines.slice(1)).toEqual([`✗ ${messageFor('NOT_A_REPOSITORY')}`])
    expect(await exists('vault/.git')).toBe(false)
  })

  it('never prints the login in the address of the remote', async () => {
    await makeWorld()
    git(
      at('vault'),
      'remote',
      'set-url',
      'origin',
      'https://me:s3cret@127.0.0.1:1/vault.git',
    )

    const { code, text } = await run()

    expect(code).toBe(1)
    expect(text).toContain(messageFor('REMOTE_UNREACHABLE'))
    expect(text).not.toContain('s3cret')
  })

  it('says how to set up a vault when there is none', async () => {
    vi.stubEnv('DEVVAULT_PATH', '')

    const { code, lines } = await run()

    expect(code).toBe(1)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toBe(
      '✗ No vault is set up yet. Run `devvault init` to create or connect one, then run this again.',
    )
  })
})
