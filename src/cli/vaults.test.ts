import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Output } from '@/cli/output'
import { runCli } from '@/cli/program'
import { toShownPath } from '@/lib/filesystem/paths'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { readSettings } from '@/lib/vault/settings'
import { createVault } from '@/lib/vault/setup'

const IDENTITY = '[user]\n  name = Vault Tester\n  email = t@example.com\n'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const run = async (args: string[]) => {
  const lines: string[] = []
  const output: Output = {
    info: (text) => lines.push(text),
    success: (text) => lines.push(`✓ ${text}`),
    warning: (text) => lines.push(`! ${text}`),
    error: (text) => lines.push(`✗ ${text}`),
  }

  const code = await runCli(args, { ask: null, output })
  return { code, lines, text: lines.join('\n') }
}

const shown = (...parts: string[]): string => toShownPath(at(...parts))

const openPath = async (): Promise<string | undefined> =>
  (await readSettings()).vaultPath

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-vaults-cli-')),
  )
  await fs.writeFile(at('gitconfig'), IDENTITY, 'utf8')
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
  vi.stubEnv('DEVVAULT_HOME', at('home'))
  vi.stubEnv('DEVVAULT_PATH', '')
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('devvault vaults', () => {
  it('names the command to run before the first setup', async () => {
    expect(await run(['vaults'])).toEqual({
      code: 0,
      lines: [
        'No vault is set up yet. Run `devvault init` to create or connect one.',
      ],
      text: expect.any(String),
    })
  })

  it('lists each vault with its folder, marks the open one and flags a missing one', async () => {
    await createVault(at('work'))
    await createVault(at('gone'))
    await createVault(at('notes'))
    await fs.rm(at('gone'), { recursive: true })

    const { code, lines } = await run(['vaults'])

    expect(code).toBe(0)
    expect(lines).toEqual([
      `  work   ${shown('work')}`,
      `  gone   ${shown('gone')}  (missing)`,
      `* notes  ${shown('notes')}`,
      '\n* is open. `devvault use <name>` opens another.',
    ])
  })

  it('warns that DEVVAULT_PATH wins over the list', async () => {
    await createVault(at('work'))
    vi.stubEnv('DEVVAULT_PATH', at('work'))

    const { lines } = await run(['vaults'])
    expect(lines.at(-1)).toMatch(/^! `DEVVAULT_PATH` is set/)
  })
})

describe('devvault use', () => {
  it('opens another vault and says a running app follows', async () => {
    await createVault(at('work'))
    await createVault(at('play'))

    const { code, lines } = await run(['use', 'work'])

    expect(code).toBe(0)
    expect(lines[0]).toBe(`✓ Opened work: ${shown('work')}`)
    expect(lines[1]).toMatch(/next page.*devvault mcp/)
    expect(await openPath()).toBe(at('work'))
  })

  it('names the command that lists the vaults when nothing matches', async () => {
    await createVault(at('work'))

    const { code, text } = await run(['use', 'nope'])

    expect(code).toBe(1)
    expect(text).toBe(
      '✗ No vault in your list is called "nope". `devvault vaults` lists them.',
    )
  })

  it('needs a vault to open', async () => {
    expect(await run(['use'])).toMatchObject({
      code: 1,
      text: expect.stringMatching(/missing required argument 'vault'/),
    })
  })
})

describe('devvault forget', () => {
  it('takes a vault off the list and says its folder stays', async () => {
    await createVault(at('old'))
    await createVault(at('open'))

    const { code, lines } = await run(['forget', 'old'])

    expect(code).toBe(0)
    expect(lines).toEqual([
      `✓ Forgot old. Its folder is still there: ${shown('old')}`,
    ])
    expect((await readSettings()).vaults).toEqual([{ path: at('open') }])
    await expect(fs.access(at('old', '.devvault'))).resolves.toBeUndefined()
  })

  it('refuses the open vault', async () => {
    await createVault(at('open'))

    const { code, text } = await run(['forget', 'open'])

    expect(code).toBe(1)
    expect(text).toMatch(/^✗ That vault is open/)
  })
})
