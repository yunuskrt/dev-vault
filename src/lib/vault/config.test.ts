import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  keepFirstVault,
  newVaultConfig,
  readVaultConfig,
  releaseKeptVault,
  resolveEnvVaultPath,
  resolveVaultPath,
} from '@/lib/vault/config'
import { saveVaultPath } from '@/lib/vault/settings'

const withEnv = async <T>(value: string | undefined, run: () => Promise<T>) => {
  const previous = process.env.DEVVAULT_PATH
  if (value === undefined) delete process.env.DEVVAULT_PATH
  else process.env.DEVVAULT_PATH = value

  try {
    return await run()
  } finally {
    if (previous === undefined) delete process.env.DEVVAULT_PATH
    else process.env.DEVVAULT_PATH = previous
  }
}

const temporaryDirs: string[] = []

const makeDir = async (): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-config-'))
  temporaryDirs.push(dir)
  return dir
}

afterEach(async () => {
  vi.unstubAllEnvs()
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('resolveVaultPath', () => {
  it('tells the user what to set when the variable is missing', async () => {
    await withEnv(undefined, async () => {
      await expect(resolveVaultPath()).rejects.toThrow(
        /doesn't know where your vault is/,
      )
      await expect(resolveEnvVaultPath()).rejects.toThrow(
        /DEVVAULT_PATH is not set/,
      )
      await expect(resolveEnvVaultPath()).rejects.toThrow(/in the terminal/)
    })
  })

  it('treats an empty variable as unset', async () => {
    await withEnv('   ', async () => {
      const error = await resolveVaultPath().catch((e: unknown) => e)
      expect((error as VaultError).code).toBe('VAULT_PATH_UNSET')
    })
  })

  it('rejects a directory that does not exist', async () => {
    await withEnv('/nope/not/a/vault', async () => {
      const error = await resolveVaultPath().catch((e: unknown) => e)
      expect((error as VaultError).code).toBe('VAULT_PATH_INVALID')
    })
  })

  it('never suggests new content for a vault that may only be away', async () => {
    await withEnv('/nope/not/a/vault', async () => {
      const error = await resolveVaultPath().catch((e: unknown) => e)
      const { message } = error as VaultError
      expect(message).toMatch(/connect it/)
      expect(message).not.toMatch(/seed/)
      expect(message).not.toContain('/nope')
      expect(message).toContain('~/.devvault/.env or the terminal')
    })
  })

  it('rejects a path that is a file', async () => {
    const dir = await makeDir()
    const file = path.join(dir, 'vault.txt')
    await fs.writeFile(file, 'x', 'utf8')

    await withEnv(file, async () => {
      await expect(resolveVaultPath()).rejects.toThrow(/not a directory/)
      await expect(resolveVaultPath()).rejects.toThrow(
        '~/.devvault/.env or the terminal',
      )
    })
  })

  it('resolves an existing directory to an absolute path', async () => {
    const dir = await makeDir()
    await withEnv(dir, async () => {
      await expect(resolveVaultPath()).resolves.toBe(path.resolve(dir))
    })
  })

  it('expands a leading ~ so one .env.local works on several machines', async () => {
    await withEnv('~/definitely-not-a-real-vault', async () => {
      const error = await resolveVaultPath().catch((e: unknown) => e)
      // It got as far as statting the expanded path rather than a literal "~".
      expect((error as VaultError).code).toBe('VAULT_PATH_INVALID')
    })
  })
})

describe('the remembered vault', () => {
  const remember = async (vault: string): Promise<void> => {
    vi.stubEnv('DEVVAULT_HOME', await makeDir())
    await saveVaultPath(vault)
  }

  it('is used when the variable is not set', async () => {
    const vault = await makeDir()
    await remember(vault)

    await withEnv(undefined, async () => {
      await expect(resolveVaultPath()).resolves.toBe(vault)
    })
  })

  it('gives way to the variable', async () => {
    const [remembered, chosen] = [await makeDir(), await makeDir()]
    await remember(remembered)

    await withEnv(chosen, async () => {
      await expect(resolveVaultPath()).resolves.toBe(chosen)
    })
  })

  it('never stands in for a variable that points nowhere', async () => {
    await remember(await makeDir())

    await withEnv('/nope/not/a/vault', async () => {
      await expect(resolveVaultPath()).rejects.toThrow(/DEVVAULT_PATH points/)
    })
  })

  it('is read again each time, so no restart is needed', async () => {
    const [first, second] = [await makeDir(), await makeDir()]
    await remember(first)

    await withEnv(undefined, async () => {
      await expect(resolveVaultPath()).resolves.toBe(first)
      await saveVaultPath(second)
      await expect(resolveVaultPath()).resolves.toBe(second)
    })
  })

  it('stays the first one found when kept, as `devvault mcp` asks', async () => {
    const [first, second] = [await makeDir(), await makeDir()]
    await remember(first)
    keepFirstVault()

    try {
      await withEnv(undefined, async () => {
        await expect(resolveVaultPath()).resolves.toBe(first)
        await saveVaultPath(second)
        await expect(resolveVaultPath()).resolves.toBe(first)
      })
    } finally {
      releaseKeptVault()
    }
  })

  it('is kept only once one is found, so setting one up later works', async () => {
    vi.stubEnv('DEVVAULT_HOME', await makeDir())
    const [first, second] = [await makeDir(), await makeDir()]
    keepFirstVault()

    try {
      await withEnv(undefined, async () => {
        await expect(resolveVaultPath()).rejects.toThrow(VaultError)
        await saveVaultPath(first)
        await expect(resolveVaultPath()).resolves.toBe(first)
        await saveVaultPath(second)
        await expect(resolveVaultPath()).resolves.toBe(first)
      })
    } finally {
      releaseKeptVault()
    }
  })

  it('says where to correct it when its folder is gone', async () => {
    await remember('/nope/not/a/vault')

    await withEnv(undefined, async () => {
      const error = await resolveVaultPath().catch((e: unknown) => e)
      const { code, message } = error as VaultError
      expect(code).toBe('VAULT_PATH_INVALID')
      expect(message).toMatch(/connect it/)
      expect(message).toContain('`devvault init`')
      expect(message).not.toContain('npm run')
      expect(message).not.toContain('.env')
      expect(message).not.toContain('/nope')
    })
  })

  it('is never what the seed script writes to', async () => {
    await remember(await makeDir())

    await withEnv(undefined, async () => {
      const error = await resolveEnvVaultPath().catch((e: unknown) => e)
      expect((error as VaultError).code).toBe('VAULT_PATH_UNSET')
    })
  })
})

describe('newVaultConfig', () => {
  it('is a config that can be read back', async () => {
    const dir = await makeDir()
    await fs.mkdir(path.join(dir, '.devvault'))
    await fs.writeFile(
      path.join(dir, '.devvault/config.json'),
      newVaultConfig(dir, 'trunk'),
    )

    await expect(readVaultConfig(dir)).resolves.toEqual({
      schemaVersion: 1,
      name: path.basename(dir),
      autoCommit: false,
      defaultBranch: 'trunk',
    })
  })
})

describe('readVaultConfig', () => {
  it('falls back to documented defaults when there is no config file', async () => {
    const dir = await makeDir()

    await expect(readVaultConfig(dir)).resolves.toEqual({
      schemaVersion: 1,
      name: path.basename(dir),
      autoCommit: false,
      defaultBranch: 'main',
    })
  })

  it('reads a config file over the defaults', async () => {
    const dir = await makeDir()
    await fs.mkdir(path.join(dir, '.devvault'), { recursive: true })
    await fs.writeFile(
      path.join(dir, '.devvault/config.json'),
      JSON.stringify({ schemaVersion: 1, name: 'Work', autoCommit: true }),
      'utf8',
    )

    await expect(readVaultConfig(dir)).resolves.toEqual({
      schemaVersion: 1,
      name: 'Work',
      autoCommit: true,
      // Absent from the file, so the default fills in.
      defaultBranch: 'main',
    })
  })

  it('refuses a malformed config rather than guessing', async () => {
    const dir = await makeDir()
    await fs.mkdir(path.join(dir, '.devvault'), { recursive: true })
    await fs.writeFile(
      path.join(dir, '.devvault/config.json'),
      '{ not json',
      'utf8',
    )

    const error = await readVaultConfig(dir).catch((e: unknown) => e)
    expect((error as VaultError).code).toBe('CONFIG_INVALID')
  })

  it('refuses a config whose fields are the wrong shape', async () => {
    const dir = await makeDir()
    await fs.mkdir(path.join(dir, '.devvault'), { recursive: true })
    await fs.writeFile(
      path.join(dir, '.devvault/config.json'),
      JSON.stringify({ schemaVersion: 2, autoCommit: 'yes' }),
      'utf8',
    )

    await expect(readVaultConfig(dir)).rejects.toThrow(VaultError)
  })

  it.each([
    ['a list', '[]'],
    ['a string', '"main"'],
    ['a number', '2'],
    ['null', 'null'],
  ])('refuses a config that is %s, not an object', async (_name, json) => {
    // Spread into the defaults, these would pass as an empty config
    const dir = await makeDir()
    await fs.mkdir(path.join(dir, '.devvault'), { recursive: true })
    await fs.writeFile(path.join(dir, '.devvault/config.json'), json, 'utf8')

    const error = await readVaultConfig(dir).catch((e: unknown) => e)
    expect((error as VaultError).code).toBe('CONFIG_INVALID')
    expect((error as VaultError).message).toMatch(/not a valid vault config/)
  })
})
