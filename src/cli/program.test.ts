import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import packageJson from '@/../package.json'
import type { Output } from '@/cli/output'
import { runCli } from '@/cli/program'
import { CancelledError } from '@/cli/questions'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { readSettings, saveVaultPath } from '@/lib/vault/settings'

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

const exists = (file: string): Promise<boolean> =>
  fs.access(at(file)).then(
    () => true,
    () => false,
  )

const remembered = async (): Promise<string | undefined> =>
  (await readSettings()).vaultPath

const makeEmptyRemote = (name = 'empty.git'): string => {
  git(base, 'init', '--bare', '-b', 'main', name)
  return at(name)
}

// A bare repository with a vault in it, as another computer pushed it
const makeRemoteVault = async (): Promise<string> => {
  await write('source/notes/hello.md', NOTE)
  git(at('source'), 'init', '-b', 'main')
  git(at('source'), 'add', '.')
  git(at('source'), 'commit', '-m', 'A vault')
  git(base, 'clone', '--bare', 'source', 'remote.git')
  return at('remote.git')
}

// Every line in order, with its sign. `null` answers stand for Ctrl+C
const run = async (
  args: string[],
  answers: Array<string | null> | 'no terminal' = 'no terminal',
) => {
  const lines: string[] = []
  const output: Output = {
    info: (text) => lines.push(text),
    success: (text) => lines.push(`✓ ${text}`),
    warning: (text) => lines.push(`! ${text}`),
    error: (text) => lines.push(`✗ ${text}`),
  }
  const ask = async (question: string): Promise<string> => {
    const answer = answers === 'no terminal' ? undefined : answers[asked++]
    lines.push(`? ${question}`)
    if (answer === undefined) throw new Error(`No answer for: ${question}`)
    if (answer === null) throw new CancelledError()
    return answer
  }
  let asked = 0

  const code = await runCli(args, {
    ask: answers === 'no terminal' ? null : ask,
    output,
  })
  const isAllAsked = answers === 'no terminal' || asked === answers.length
  if (!isAllAsked) throw new Error(`Not asked: ${answers.slice(asked)}`)

  return { code, lines, text: lines.join('\n') }
}

const runCliWithBrokenQuestions = async () => {
  const lines: string[] = []
  const silent = () => {}
  const code = await runCli(['init'], {
    ask: async () => {
      throw new Error('no https://me:secret@host/x')
    },
    output: {
      info: silent,
      success: silent,
      warning: silent,
      error: (text) => lines.push(`✗ ${text}`),
    },
  })
  return { code, lines }
}

const REMOTE_QUESTION =
  '? Git address of an empty repository, to sync with (Enter to skip): '

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-cli-')),
  )
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  vi.stubEnv('DEVVAULT_PATH', '')
  await setGitConfig(IDENTITY)
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('the program', () => {
  it('shows its version and its help', async () => {
    expect(await run(['--version'])).toMatchObject({
      code: 0,
      text: packageJson.version,
    })
    const help = await run(['init', '--help'])
    expect(help.code).toBe(0)
    expect(help.text).toMatch(/--remote <address>[\s\S]*--clone <address>/)
    expect(await run([])).toMatchObject({
      code: 0,
      text: expect.stringContaining('init [options] [folder]'),
    })
  })

  it.each([
    [['nope'], /^✗ unknown command 'nope'$/],
    [['init', 'a', '--bogus'], /^✗ unknown option '--bogus'$/],
    [['init', 'a', '--clone', 'x', '--remote', 'y'], /^✗ .*cannot be used/],
    [['init', 'a', 'https://me:secret@host/x'], /^✗ too many arguments/],
    [['init'], /^✗ Name the folder of your vault/],
    [['init', '--clone', 'x'], /^✗ Name the folder of your vault/],
    [['init', ' '], /^✗ Name the folder of your vault/],
  ])('refuses %j with a reason', async (args, expected) => {
    const { code, text } = await run(args)

    expect(code).toBe(1)
    expect(text).toMatch(expected)
    expect(text).not.toContain('secret')
    expect(await remembered()).toBeUndefined()
  })

  it('lists mcp, which needs a way to serve', async () => {
    expect((await run([])).text).toContain('mcp ')
    expect(await run(['mcp'])).toMatchObject({
      code: 1,
      text: expect.stringMatching(/^✗ Something went wrong: .*serve/),
    })
  })

  it('asks nothing when an argument is given, also in a terminal', async () => {
    expect((await run(['init', '--clone', 'x'], [])).code).toBe(1)
    expect((await run(['init', at('vault')], [])).code).toBe(0)
  })
})

describe('init with arguments', () => {
  it('creates a vault, and says how to sync it', async () => {
    const quote = process.platform === 'win32' ? '"' : "'"
    const { code, lines } = await run(['init', at('my vault')])

    expect(code).toBe(0)
    expect(lines).toEqual([
      `✓ Created a vault in ${at('my vault')}`,
      '✓ DevVault will use it from now on',
      `\nNext: start DevVault. To sync with another computer, make an empty repository on your Git host and run:\n  devvault init ${quote}${at('my vault')}${quote} --remote <address>`,
    ])
    expect(await remembered()).toBe(at('my vault'))
  })

  it('adds a remote to a new vault, and later to one that is there', async () => {
    const first = await run([
      'init',
      at('one'),
      '--remote',
      makeEmptyRemote('1.git'),
    ])
    await run(['init', at('two')])
    const second = await run([
      'init',
      at('two'),
      '--remote',
      makeEmptyRemote('2.git'),
    ])

    for (const { code, lines } of [first, second]) {
      expect(code).toBe(0)
      expect(lines.slice(-2)).toEqual([
        '✓ Sync will use that repository',
        '\nNext: start DevVault, and click Sync to push the vault.',
      ])
    }
    expect(git(at('two'), 'remote', 'get-url', 'origin')).toBe(at('2.git'))
  })

  it('makes nothing when the address of the remote is wrong', async () => {
    const { code, text } = await run(['init', at('v'), '--remote', 'ext::sh'])

    expect(code).toBe(1)
    expect(text).toMatch(/^✗ That isn't an address/)
    expect(await exists('v')).toBe(false)
  })

  it('clones a vault that has its remote already', async () => {
    const remote = await makeRemoteVault()
    const { code, lines } = await run(['init', at('v'), '--clone', remote])

    expect(code).toBe(0)
    expect(lines).toEqual([
      'Cloning…',
      `✓ Cloned the vault into ${at('v')}`,
      '✓ DevVault will use it from now on',
      '\nNext: start DevVault.',
    ])
    expect(await exists('v/notes/hello.md')).toBe(true)
  })

  it('names the vault that was used before, and leaves it alone', async () => {
    await run(['init', at('old')])
    const { text } = await run(['init', at('new')])

    expect(text).toContain(`instead of ${at('old')}`)
    expect(await remembered()).toBe(at('new'))
    expect(git(at('old'), 'status', '--porcelain')).toBe('')
  })

  it('only says how to start Git in a vault without it', async () => {
    await write('vault/notes/hello.md', NOTE)
    const { code, lines } = await run(['init', at('vault')])

    expect(code).toBe(0)
    expect(lines[0]).toBe(`✓ Connected the vault in ${at('vault')}`)
    expect(lines[2]).toMatch(/^! This vault isn't in Git.*git init -b main/)
    expect(lines[3]).toBe('\nNext: start DevVault.')
    expect(await exists('vault/.git')).toBe(false)
  })

  it('warns that DEVVAULT_PATH wins', async () => {
    vi.stubEnv('DEVVAULT_PATH', '/another/vault')
    const { lines } = await run(['init', at('vault')])

    expect(lines[2]).toMatch(/^! `DEVVAULT_PATH` is set, and it wins/)
    expect(lines[2]).toContain(
      'Remove it from `~/.devvault/.env` or your shell',
    )
    expect(lines[2]).not.toContain('/another/vault')
  })

  it('says why it refuses a folder', async () => {
    await write('project/src/index.ts')
    const { code, text } = await run(['init', at('project')])

    expect(code).toBe(1)
    expect(text).toMatch(/^✗ That folder holds other files/)
    expect(await remembered()).toBeUndefined()
  })

  it('checks Git before it writes, for a new vault and an old one', async () => {
    await write('old/notes/hello.md', NOTE)
    const expectRefusal = async (expected: string) => {
      for (const folder of ['new', 'old']) {
        const { code, lines } = await run(['init', at(folder)])
        expect(code).toBe(1)
        expect(lines).toEqual([expect.stringContaining(expected)])
      }
      expect(await exists('new')).toBe(false)
      expect(await remembered()).toBeUndefined()
    }

    await setGitConfig('')
    await expectRefusal('git config --global user.email')

    resetGitCaches()
    vi.stubEnv('PATH', at('no-programs'))
    await expectRefusal('https://git-scm.com/downloads')
  })

  it('can run twice with the same remote', async () => {
    const command = ['init', at('vault'), '--remote', makeEmptyRemote()]
    await run(command)

    expect(await run(command)).toMatchObject({
      code: 0,
      lines: [
        `✓ Connected the vault in ${at('vault')}`,
        '✓ DevVault will use it from now on',
        '✓ Sync will use that repository',
        '\nNext: start DevVault, and click Sync to push the vault.',
      ],
    })
  })

  it('keeps the old vault in use when a remote can not be added', async () => {
    const remote = makeEmptyRemote('1.git')
    await run(['init', at('other'), '--remote', remote])
    await run(['init', at('old')])
    await write('plain/notes/hello.md', NOTE)

    const expectRefusal = async (folder: string, expected: RegExp) => {
      const { code, lines } = await run([
        'init',
        at(folder),
        '--remote',
        makeEmptyRemote('2.git'),
      ])
      expect(code).toBe(1)
      expect(lines).toEqual([expect.stringMatching(expected)])
      expect(await remembered()).toBe(at('old'))
    }

    await expectRefusal('other', /^✗ This vault already has a remote/)
    await expectRefusal('plain', /^✗ .*not a Git repository yet/)
  })

  it.skipIf(process.platform === 'win32')(
    'gives a command that the shell reads as one path',
    async () => {
      const folder = at("it's (my) $vault")
      const { lines } = await run(['init', folder])
      const command = lines.at(-1)?.split('\n').at(-1) ?? ''
      const words = execFileSync(
        'sh',
        [
          '-c',
          `devvault() { printf '%s\\n' "$@"; }\n${command.replace('<address>', 'x')}`,
        ],
        { encoding: 'utf8' },
      )

      expect(words.split('\n').slice(0, 2)).toEqual(['init', folder])
    },
  )

  it('stops on broken settings before it makes anything', async () => {
    await write('home/settings.json', '{ nope')
    const { code, text } = await run(['init', at('vault')])

    expect(code).toBe(1)
    expect(text).toMatch(/settings\.json.*not valid JSON/)
    expect(await exists('vault')).toBe(false)
  })
})

describe('a login that fails', () => {
  let server: http.Server
  let address: string

  beforeEach(async () => {
    await setGitConfig(`${IDENTITY}[credential]\n  helper =\n`)
    server = http.createServer((_request, response) => {
      response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="x"' })
      response.end()
    })
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    )
    const { port } = server.address() as AddressInfo
    address = `http://me:secret@127.0.0.1:${port}/vault.git`
  })

  afterEach(() => {
    server.closeAllConnections()
    server.close()
  })

  it.each(['--clone', '--remote'])(
    'says how to check it, without the login, for %s',
    async (option) => {
      const { code, text } = await run(['init', at('v'), option, address])

      expect(code).toBe(1)
      expect(text).toMatch(/Could not authenticate.*git ls-remote .?http:/)
      expect(text).not.toMatch(/secret|me:/)
    },
  )
})

describe('init with questions', () => {
  it('creates a vault in the folder that was typed', async () => {
    const remote = makeEmptyRemote()
    const { code, lines } = await run(['init'], ['', at('vault'), remote])

    expect(code).toBe(0)
    expect(lines).toEqual([
      'Where is your vault?\n  1  Create a new one\n  2  Use a folder on this computer\n  3  Clone it from a Git address',
      '? Choose 1, 2 or 3 [1]: ',
      '? Folder [~/devvault]: ',
      REMOTE_QUESTION,
      `✓ Created a vault in ${at('vault')}`,
      '✓ DevVault will use it from now on',
      '✓ Sync will use that repository',
      '\nNext: start DevVault, and click Sync to push the vault.',
    ])
  })

  it('takes ~/devvault when nothing is typed', async () => {
    vi.stubEnv('HOME', base)
    vi.stubEnv('USERPROFILE', base)
    await run(['init'], ['1', '', ''])

    expect(await remembered()).toBe(at('devvault'))
  })

  it('asks the same again after each wrong answer', async () => {
    await write('project/src/index.ts')
    const used = await makeRemoteVault()
    const { code, lines } = await run(
      ['init'],
      [
        '4',
        'constructor',
        '1',
        at('project'),
        at('vault'),
        '-x',
        used,
        at('gone.git'),
        '',
      ],
    )

    expect(code).toBe(0)
    expect(lines.filter((line) => /^[?✗]/.test(line))).toEqual([
      '? Choose 1, 2 or 3 [1]: ',
      '✗ That is not one of the choices.',
      '? Choose 1, 2 or 3 [1]: ',
      '✗ That is not one of the choices.',
      '? Choose 1, 2 or 3 [1]: ',
      '? Folder [~/devvault]: ',
      expect.stringMatching(/^✗ That folder holds other files/),
      '? Folder [~/devvault]: ',
      REMOTE_QUESTION,
      expect.stringMatching(/^✗ That isn't an address/),
      REMOTE_QUESTION,
      expect.stringMatching(/^✗ That repository already has commits/),
      REMOTE_QUESTION,
      expect.stringMatching(/^✗ Could not reach the remote.*git ls-remote/),
      REMOTE_QUESTION,
    ])
    expect(git(at('vault'), 'remote')).toBe('')
  })

  it('offers to use a vault where a new one was asked for', async () => {
    await write('vault/notes/hello.md', NOTE)
    git(at('vault'), 'init')
    const { lines } = await run(
      ['init'],
      ['1', at('vault'), 'n', at('vault'), ''],
    )

    expect(lines).toContain('✗ Choose another folder, then.')
    expect(lines).toContain(`✓ Connected the vault in ${at('vault')}`)
    expect(git(at('vault'), 'status', '--porcelain')).toBe('?? notes/')
  })

  it.each([
    ['', true, '\nNext: start DevVault, and commit your items.'],
    ['n', false, '\nNext: start DevVault.'],
  ])(
    'starts Git in a vault after the answer "%s": %s',
    async (answer, isStarted, next) => {
      await write('vault/notes/hello.md', NOTE)
      const { lines } = await run(['init'], ['2', at('vault'), answer])

      expect(await exists('vault/.git')).toBe(isStarted)
      expect(lines.at(-1)).toBe(next)
      expect(await remembered()).toBe(at('vault'))
    },
  )

  it('asks for another folder when there is no vault in it', async () => {
    await write('vault/.devvault/config.json', '{ nope')
    const { code, lines } = await run(
      ['init'],
      ['2', at('none'), at('vault'), null],
    )

    expect(code).toBe(1)
    expect(lines).toContain('✗ There is no vault in that folder.')
    expect(lines).toContain('✗ .devvault/config.json is not valid JSON.')
    expect(lines.at(-1)).toBe('✗ Stopped.')
  })

  it('asks for the address again until the clone works', async () => {
    const remote = await makeRemoteVault()
    const { code, lines } = await run(
      ['init'],
      ['3', at('source'), at('vault'), '', at('gone.git'), remote],
    )

    expect(code).toBe(0)
    expect(lines).toContainEqual(expect.stringMatching(/isn't empty/))
    expect(
      lines.filter((line) => line === '? Git address to clone: '),
    ).toHaveLength(3)
    expect(lines).toContain(`✓ Cloned the vault into ${at('vault')}`)
  })

  it('stops after a clone that is no vault, as it stays there', async () => {
    await write('code/src/index.ts')
    git(at('code'), 'init')
    git(at('code'), 'add', '.')
    git(at('code'), 'commit', '-m', 'Code')
    const { code, lines } = await run(['init'], ['3', at('v'), at('code')])

    expect(code).toBe(1)
    expect(lines.at(-1)).toMatch(/not a vault.*still there/)
  })

  it('asks before it changes to another vault', async () => {
    await saveVaultPath('/the/old/vault')
    const question =
      '? DevVault has the vault in /the/old/vault open. Open this one instead? /the/old/vault stays in your list. [y/N]: '

    const no = await run(['init'], ['1', at('vault'), ''])
    expect(no.code).toBe(0)
    expect(no.lines.slice(-2)).toEqual([question, 'Nothing was changed.'])
    expect(await exists('vault')).toBe(false)
    expect(await remembered()).toBe('/the/old/vault')

    await run(['init'], ['1', at('vault'), 'y', ''])
    expect(await remembered()).toBe(at('vault'))

    const same = await run(['init'], ['2', at('vault')])
    expect(same.text).not.toContain('Open this one instead')
  })

  it('stops at the folder when Git has no name and email', async () => {
    await setGitConfig('')
    const { code, lines } = await run(['init'], ['1', at('vault')])

    expect(code).toBe(1)
    expect(lines.at(-1)).toMatch(/^✗ Git needs your name and email/)
  })

  it('shows an error that nobody expected without a login or a stack', async () => {
    const { code, lines } = await runCliWithBrokenQuestions()

    expect(code).toBe(1)
    expect(lines).toEqual(['✗ Something went wrong: no https://***@host/x'])
  })

  it('makes nothing when it is stopped at the last question', async () => {
    const { code, lines } = await run(['init'], ['1', at('vault'), null])

    expect(code).toBe(1)
    expect(lines.at(-1)).toBe('✗ Stopped.')
    expect(await exists('vault')).toBe(false)
  })
})
