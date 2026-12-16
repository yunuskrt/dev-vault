import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { settingsFolder } from '@/lib/vault/settings'
import { loadSettingsEnv } from '@/lib/vault/settings-env'

type Env = Record<string, string | undefined>

const FILE_KEY = 'sk-from-the-settings-file'
const FILE_PATH = '/vaults/from-the-file'

let home: string

const writeEnvFile = (text: string): Promise<void> =>
  fs.writeFile(path.join(home, '.env'), text)

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-settings-env-'))
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(home, { recursive: true, force: true })
})

describe('loadSettingsEnv', () => {
  it('fills what nothing else set from the .env in DEVVAULT_HOME', async () => {
    await writeEnvFile(
      `OPENAI_API_KEY=${FILE_KEY}\nDEVVAULT_PATH="${FILE_PATH}"\n`,
    )
    const env: Env = { DEVVAULT_HOME: home }

    const { warning, names } = loadSettingsEnv(env)

    expect(warning).toBeNull()
    expect(names.toSorted()).toEqual(['DEVVAULT_PATH', 'OPENAI_API_KEY'])
    expect(env.OPENAI_API_KEY).toBe(FILE_KEY)
    expect(env.DEVVAULT_PATH).toBe(FILE_PATH)
  })

  it('lets the terminal and .env.local win, as both are set first', async () => {
    await writeEnvFile(`OPENAI_API_KEY=${FILE_KEY}\nDEVVAULT_PATH=${FILE_PATH}`)
    const env: Env = {
      DEVVAULT_HOME: home,
      OPENAI_API_KEY: 'sk-from-the-terminal',
      DEVVAULT_PATH: '/vaults/from-env-local',
    }

    expect(loadSettingsEnv(env).names).toEqual([])
    expect(env.OPENAI_API_KEY).toBe('sk-from-the-terminal')
    expect(env.DEVVAULT_PATH).toBe('/vaults/from-env-local')
  })

  it('keeps a variable that was set to empty on purpose', async () => {
    await writeEnvFile(`DEVVAULT_PATH=${FILE_PATH}`)
    const env: Env = { DEVVAULT_HOME: home, DEVVAULT_PATH: '' }

    loadSettingsEnv(env)

    expect(env.DEVVAULT_PATH).toBe('')
  })

  it('takes a missing file, or a missing folder, as nothing set', () => {
    for (const folder of [home, path.join(home, 'not-made-yet')]) {
      const env: Env = { DEVVAULT_HOME: folder }

      expect(loadSettingsEnv(env)).toEqual({ warning: null, names: [] })
      expect(env).toEqual({ DEVVAULT_HOME: folder })
    }
  })

  it('warns once and goes on when the file cannot be read', async () => {
    await fs.mkdir(path.join(home, '.env'))
    const env: Env = { DEVVAULT_HOME: home }

    expect(loadSettingsEnv(env)).toEqual({
      warning:
        "`~/.devvault/.env` can't be read, so DevVault goes on without it.",
      names: [],
    })
    expect(env).toEqual({ DEVVAULT_HOME: home })
  })

  it('never prints what the file holds', async () => {
    await writeEnvFile(`OPENAI_API_KEY=${FILE_KEY}`)
    const printed = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
      vi.spyOn(process.stdout, 'write'),
      vi.spyOn(process.stderr, 'write'),
    ]

    const result = loadSettingsEnv({ DEVVAULT_HOME: home })

    expect(JSON.stringify(result)).not.toContain(FILE_KEY)
    for (const spy of printed) expect(spy).not.toHaveBeenCalled()
  })
})

describe('settingsFolder', () => {
  it('is DEVVAULT_HOME when set, or ~/.devvault', () => {
    expect(settingsFolder({ DEVVAULT_HOME: home })).toBe(home)
    expect(settingsFolder({ DEVVAULT_HOME: '  ' })).toBe(
      path.join(os.homedir(), '.devvault'),
    )
    expect(settingsFolder({})).toBe(path.join(os.homedir(), '.devvault'))
  })
})
