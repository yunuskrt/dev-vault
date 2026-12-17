import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Output } from '@/cli/output'
import { runCli } from '@/cli/program'
import type { AppProcess, StartSystem } from '@/cli/start'
import { toShownPath } from '@/lib/filesystem/paths'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { saveVaultPath } from '@/lib/vault/settings'
import { createVault } from '@/lib/vault/setup'

// What happens once the app answers, or instead of answering
type Script = 'ctrl-c' | 'exits' | 'ctrl-c-before-up'

type Fake = {
  system: StartSystem
  launched: Parameters<StartSystem['launch']>[0][]
  opened: string[]
}

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const makeFake = (
  script: Script,
  overrides: Partial<StartSystem> = {},
): Fake => {
  const launched: Fake['launched'] = []
  const opened: string[] = []
  let interrupt = () => {}
  let exit = (_code: number) => {}

  const app: AppProcess = {
    exited: new Promise((resolve) => {
      exit = resolve
    }),
    // As Next does on SIGINT
    stop: () => exit(0),
  }

  const system: StartSystem = {
    findApp: async () => ({
      root: '/the/app',
      hasBuild: true,
      isSourceCheckout: true,
    }),
    isPortFree: async () => true,
    launch: (command) => {
      launched.push(command)
      return app
    },
    waitUntilUp: async () => {
      if (script === 'ctrl-c-before-up') {
        interrupt()
        return false
      }
      // After the CLI has printed its line and opened the browser
      setTimeout(() => (script === 'ctrl-c' ? interrupt() : exit(3)), 0)
      return true
    },
    openBrowser: async (url) => {
      opened.push(url)
      return true
    },
    onInterrupt: (handler) => {
      interrupt = handler
    },
    ...overrides,
  }

  return { system, launched, opened }
}

const run = async (args: string[], fake: Fake) => {
  const lines: string[] = []
  const output: Output = {
    info: (text) => lines.push(text),
    success: (text) => lines.push(`✓ ${text}`),
    warning: (text) => lines.push(`! ${text}`),
    error: (text) => lines.push(`✗ ${text}`),
  }
  const code = await runCli(['start', ...args], {
    ask: null,
    output,
    startSystem: fake.system,
  })
  return { code, lines }
}

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-start-')),
  )
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  // Empty, not left out: .env.local could name the real vault
  vi.stubEnv('DEVVAULT_PATH', '')
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('devvault start', () => {
  it('runs next start on this computer only, from the app folder', async () => {
    const fake = makeFake('ctrl-c')

    await run(['--port', '3100'], fake)

    expect(fake.launched).toEqual([
      {
        args: ['start', '-H', '127.0.0.1', '-p', '3100'],
        cwd: '/the/app',
        env: process.env,
      },
    ])
  })

  it('uses port 3000 when none is given', async () => {
    const fake = makeFake('ctrl-c')

    await run([], fake)

    expect(fake.launched[0].args).toContain('3000')
  })

  it('says where it runs, opens it, and stops on Ctrl+C', async () => {
    await createVault(at('vault'))
    const fake = makeFake('ctrl-c')

    const { code, lines } = await run(['--port', '3100'], fake)

    expect(code).toBe(0)
    expect(lines).toEqual([
      `Vault: ${toShownPath(at('vault'))}`,
      '✓ DevVault is running at http://127.0.0.1:3100. Press Ctrl+C to stop.',
      'DevVault stopped.',
    ])
    expect(fake.opened).toEqual(['http://127.0.0.1:3100'])
  })

  it('opens no browser with --no-open', async () => {
    const fake = makeFake('ctrl-c')

    await run(['--no-open'], fake)

    expect(fake.opened).toEqual([])
  })

  it('keeps running when the browser cannot be opened', async () => {
    const fake = makeFake('ctrl-c', { openBrowser: async () => false })

    const { code, lines } = await run(['--port', '3100'], fake)

    expect(code).toBe(0)
    expect(lines).toContain(
      '! Could not open a browser. Open http://127.0.0.1:3100 yourself.',
    )
  })

  it('stops quietly on Ctrl+C before the app answers', async () => {
    const fake = makeFake('ctrl-c-before-up')

    const { code, lines } = await run([], fake)

    expect(code).toBe(0)
    expect(lines.at(-1)).toBe('DevVault stopped.')
    expect(fake.opened).toEqual([])
  })

  it('ends with the code of an app that stops on its own', async () => {
    const { code, lines } = await run([], makeFake('exits'))

    expect(code).toBe(3)
    expect(lines.at(-1)).toMatch(/stopped on its own/)
  })
})

describe('the vault line', () => {
  it('names the vault that DEVVAULT_PATH chose', async () => {
    await fs.mkdir(at('by-hand'), { recursive: true })
    vi.stubEnv('DEVVAULT_PATH', at('by-hand'))

    const { lines } = await run([], makeFake('ctrl-c'))

    expect(lines[0]).toBe(
      `Vault: ${toShownPath(at('by-hand'))}, from DEVVAULT_PATH`,
    )
  })

  it('says that the app will ask for a vault when none is set up', async () => {
    const fake = makeFake('ctrl-c')

    const { code, lines } = await run([], fake)

    expect(lines[0]).toBe('No vault is set up yet. DevVault will ask for one.')
    expect(code).toBe(0)
    expect(fake.launched).toHaveLength(1)
  })

  it('warns about a vault that is gone, and starts anyway', async () => {
    await saveVaultPath(at('gone'))
    const fake = makeFake('ctrl-c')

    const { lines } = await run([], fake)

    expect(lines[0]).toMatch(/^! Your vault's directory does not exist/)
    expect(lines[0]).not.toContain(at('gone'))
    expect(fake.launched).toHaveLength(1)
  })
})

describe('refusals', () => {
  it.each(['0', '65536', '3.5', 'abc', '-1'])(
    'refuses the port %s',
    async (port) => {
      const fake = makeFake('ctrl-c')

      const { code, lines } = await run(['--port', port], fake)

      expect(code).toBe(1)
      expect(lines.join('\n')).toMatch(/is not a port/)
      expect(fake.launched).toEqual([])
    },
  )

  it('refuses a port that is in use', async () => {
    const fake = makeFake('ctrl-c', { isPortFree: async () => false })

    const { code, lines } = await run(['--port', '3000'], fake)

    expect(code).toBe(1)
    expect(lines).toEqual([
      '✗ Port 3000 is in use, maybe by DevVault itself. Use --port to choose another.',
    ])
    expect(fake.launched).toEqual([])
  })

  it('names npm run build when a checkout is not built', async () => {
    const fake = makeFake('ctrl-c', {
      findApp: async () => ({
        root: '/the/app',
        hasBuild: false,
        isSourceCheckout: true,
      }),
    })

    const { code, lines } = await run([], fake)

    expect(code).toBe(1)
    expect(lines).toEqual([
      "✗ DevVault isn't built yet. Run `npm run build` in the project folder, then run this again.",
    ])
    expect(fake.launched).toEqual([])
  })

  it('says to install again when an installed copy has no build', async () => {
    const fake = makeFake('ctrl-c', {
      findApp: async () => ({
        root: '/the/app',
        hasBuild: false,
        isSourceCheckout: false,
      }),
    })

    const { code, lines } = await run([], fake)

    expect(code).toBe(1)
    expect(lines).toEqual([
      '✗ This copy of DevVault has no build of the app. Install DevVault again with npm, then run this again.',
    ])
    expect(fake.launched).toEqual([])
  })
})
