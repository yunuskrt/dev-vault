import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { createGitService, resetGitCaches } from '@/lib/git/simple-git-service'

const temporaryDirs: string[] = []

const makeVault = async (): Promise<{ root: string; seen: string }> => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-env-'))
  temporaryDirs.push(base)

  const root = path.join(base, 'vault')
  const seen = path.join(base, 'seen.txt')
  const ssh = path.join(base, 'ssh.sh')

  // Stands in for ssh: records what Git handed down, then refuses to connect
  await fs.writeFile(ssh, `#!/bin/sh\nenv > '${seen}'\nexit 1\n`, {
    mode: 0o755,
  })
  await fs.mkdir(root)
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root })
  execFileSync('git', ['remote', 'add', 'origin', 'ssh://example.invalid/v'], {
    cwd: root,
  })

  vi.stubEnv('GIT_SSH_COMMAND', `'${ssh}'`)
  return { root, seen }
}

const environmentSeenByGit = async (
  exported: Record<string, string> = {},
): Promise<Record<string, string>> => {
  const { root, seen } = await makeVault()
  for (const [name, value] of Object.entries(exported)) vi.stubEnv(name, value)

  await expect(createGitService(root).sync()).rejects.toThrow()

  const lines = (await fs.readFile(seen, 'utf8')).split('\n')
  return Object.fromEntries(
    lines.map((line) => {
      const [name, ...value] = line.split('=')
      return [name, value.join('=')]
    }),
  )
}

const GERMAN = { LC_ALL: 'de_DE.UTF-8', LANG: 'de_DE.UTF-8' }

// The capital letter depends on the version of Git
const GERMAN_ANSWER = /kein Git-Repository/i

const answerInGerman = (): string =>
  spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: os.tmpdir(),
    env: { ...process.env, ...GERMAN, LANGUAGE: 'de' },
    encoding: 'utf8',
  }).stderr

// Git's own translation, and the language itself, may not be installed
const speaksGerman = (): boolean => GERMAN_ANSWER.test(answerInGerman())

// CI installs German on Linux, so there a missing one must not go unseen
const mustSpeakGerman = Boolean(process.env.CI) && process.platform === 'linux'

afterEach(async () => {
  vi.unstubAllEnvs()
  resetGitCaches()
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('the environment a real git fetch runs in', () => {
  it('keeps the settings a user relies on to log in', async () => {
    const exported = {
      GIT_ASKPASS: '/opt/askpass',
      SSH_ASKPASS: '/opt/ssh-askpass',
      GIT_SSL_CAINFO: '/opt/company-ca.pem',
      GIT_SSL_CAPATH: '/opt/company-cas',
      GIT_SSL_CERT: '/opt/client.pem',
      GIT_SSL_KEY: '/opt/client.key',
    }

    expect(await environmentSeenByGit(exported)).toMatchObject(exported)
  })

  it('carries the variables DevVault sets for every command', async () => {
    expect(await environmentSeenByGit()).toMatchObject({
      GIT_TERMINAL_PROMPT: '0',
      GIT_EDITOR: 'true',
      GIT_OPTIONAL_LOCKS: '0',
      LANGUAGE: 'en',
    })
  })

  it.skipIf(!speaksGerman() && !mustSpeakGerman)(
    'reads an error of Git when the user has another language',
    async () => {
      expect(answerInGerman()).toMatch(GERMAN_ANSWER)
      const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-env-'))
      temporaryDirs.push(folder)
      for (const [name, value] of Object.entries(GERMAN)) {
        vi.stubEnv(name, value)
      }

      await expect(createGitService(folder).status()).rejects.toMatchObject({
        code: 'NOT_A_REPOSITORY',
      })
    },
  )

  it('drops variables that could point Git at another repository', async () => {
    const seen = await environmentSeenByGit({
      GIT_DIR: '/somewhere/else/.git',
      GIT_WORK_TREE: '/somewhere/else',
      GIT_INDEX_FILE: '/somewhere/else/index',
    })

    expect(seen).not.toHaveProperty('GIT_DIR')
    expect(seen).not.toHaveProperty('GIT_WORK_TREE')
    expect(seen).not.toHaveProperty('GIT_INDEX_FILE')
  })
})
