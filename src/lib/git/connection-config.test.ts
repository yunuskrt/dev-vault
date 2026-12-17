import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { connectionConfig } from '@/lib/git/connection-config'
import { gitFor, resetGitCaches } from '@/lib/git/simple-git-service'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8' })

const set = (key: string, value: string): string =>
  git(at('vault'), 'config', '--add', key, value)

// As Git reads it back, so the quotes are tested too
const copied = async (): Promise<string[]> => {
  await fs.writeFile(at('copy'), await connectionConfig(gitFor(at('vault'))))
  return git(base, 'config', '--file', at('copy'), '--list', '-z')
    .split('\0')
    .filter(Boolean)
}

beforeEach(async () => {
  resetGitCaches()
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-connection-test-')),
  )
  await fs.writeFile(at('gitconfig'), '', 'utf8')
  vi.stubEnv('GIT_CONFIG_GLOBAL', at('gitconfig'))
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
  git(base, 'init', at('vault'))
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await fs.rm(base, { recursive: true, force: true, maxRetries: 3 })
})

describe('connectionConfig', () => {
  it('copies how to connect, and nothing else', async () => {
    const command = 'ssh -i "C:\\keys\\work" -o User=me # not a comment'
    set('core.sshCommand', command)
    set('http.proxy', 'http://proxy.example.com:8080')
    set('url.git@work:.insteadOf', 'https://Git.example.com/')
    set('remote.origin.url', 'https://git.example.com/vault.git')
    set('user.name', 'Vault Tester')

    expect(await copied()).toEqual(
      expect.arrayContaining([
        `core.sshcommand\n${command}`,
        'http.proxy\nhttp://proxy.example.com:8080',
        'url.git@work:.insteadof\nhttps://Git.example.com/',
      ]),
    )
    expect((await copied()).join('\n')).not.toMatch(/remote\.|user\./)
  })

  it('clears a list first, so a login is not sent twice', async () => {
    set('http.https://git.example.com/.extraHeader', 'Authorization: a')
    set('credential.https://git.example.com.helper', 'store')

    const all = await copied()
    const header = 'http.https://git.example.com/.extraheader\n'

    expect(all.filter((entry) => entry.startsWith(header))).toEqual([
      header,
      `${header}Authorization: a`,
    ])
    expect(all.indexOf('credential.helper\n')).toBeGreaterThan(-1)
    expect(all.indexOf('credential.helper\n')).toBeLessThan(
      all.indexOf('credential.https://git.example.com.helper\nstore'),
    )
  })
})
