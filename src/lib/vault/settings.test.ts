import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { readSettings, saveVaultPath } from '@/lib/vault/settings'

let base: string
let home: string
let file: string

const write = async (contents: string): Promise<void> => {
  await fs.mkdir(home, { recursive: true })
  await fs.writeFile(file, contents, 'utf8')
}

const codeOf = async (run: () => Promise<unknown>): Promise<string> => {
  const error = await run().catch((e: unknown) => e)
  if (!(error instanceof VaultError)) throw new Error('No VaultError')
  return error.code
}

beforeEach(async () => {
  base = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-settings-'))
  home = path.join(base, 'home')
  file = path.join(home, 'settings.json')
  vi.stubEnv('DEVVAULT_HOME', home)
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true })
})

describe('readSettings', () => {
  it('is empty before the first setup', async () => {
    await expect(readSettings()).resolves.toEqual({})
  })

  it.each([
    ['not JSON', '{ nope'],
    ['a list', '[]'],
    ['null', 'null'],
    ['a path that is no text', '{"vaultPath": 3}'],
    ['a relative path', '{"vaultPath": "vault"}'],
  ])('refuses a file that holds %s', async (_name, contents) => {
    await write(contents)
    expect(await codeOf(readSettings)).toBe('SETTINGS_INVALID')
  })

  it('says what is wrong with a relative path', async () => {
    await write('{"vaultPath": "vault"}')
    await expect(readSettings()).rejects.toThrow(/`vaultPath` as a full path/)
  })

  it('understands `~`, as the user may correct the file by hand', async () => {
    await write('{"vaultPath": "~/devvault"}')

    await expect(readSettings()).resolves.toEqual({
      vaultPath: path.join(os.homedir(), 'devvault'),
    })
  })

  it('never shows the full path of the file', async () => {
    await write('{ nope')
    await expect(readSettings()).rejects.toThrow(
      /^`~\/\.devvault\/settings\.json` is not valid JSON/,
    )
  })
})

describe('saveVaultPath', () => {
  it('makes the folder and can be read back', async () => {
    await saveVaultPath('/some/vault')

    await expect(readSettings()).resolves.toEqual({ vaultPath: '/some/vault' })
  })

  it('keeps the keys it does not know', async () => {
    await write('{"theme": "dark", "vaultPath": "/old"}')
    await saveVaultPath('/new')

    await expect(readSettings()).resolves.toEqual({
      theme: 'dark',
      vaultPath: '/new',
    })
  })

  it('leaves no draft behind', async () => {
    await saveVaultPath('/some/vault')
    expect(await fs.readdir(home)).toEqual(['settings.json'])
  })

  it('never replaces a file it can not read', async () => {
    await write('{ nope')

    expect(await codeOf(() => saveVaultPath('/new'))).toBe('SETTINGS_INVALID')
    expect(await fs.readFile(file, 'utf8')).toBe('{ nope')
  })

  it('tries again while another program has the file open', async () => {
    await write('{"vaultPath": "/old"}')
    const busy = Object.assign(new Error('busy'), { code: 'EBUSY' })
    const rename = vi.spyOn(fs, 'rename').mockRejectedValueOnce(busy)

    await saveVaultPath('/new')
    expect(rename).toHaveBeenCalledTimes(2)
    rename.mockRestore()

    await expect(readSettings()).resolves.toEqual({ vaultPath: '/new' })
  })

  it('keeps the old file when the new one can not be put in place', async () => {
    await write('{"vaultPath": "/old"}')
    const rename = vi.spyOn(fs, 'rename').mockRejectedValue(new Error('full'))

    expect(await codeOf(() => saveVaultPath('/new'))).toBe('SETTINGS_INVALID')
    rename.mockRestore()

    await expect(readSettings()).resolves.toEqual({ vaultPath: '/old' })
    expect(await fs.readdir(home)).toEqual(['settings.json'])
  })
})
