import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { parse } from 'yaml'

import {
  assertTemporary,
  makeGitConfig,
  PROJECT_ROOT,
  testEnvironment,
} from './environment'

export type VaultFile = {
  frontmatter: Record<string, unknown>
  body: string
}

// The vault on one computer
export type Checkout = {
  root: string
  git: (...args: string[]) => string
  has: (file: string) => boolean
  bytes: (file: string) => Buffer
  read: (file: string) => VaultFile
  write: (file: string, text: string) => void
  // As if edited by hand: the frontmatter stays
  setBody: (file: string, body: string) => void
  commitAll: (message: string) => void
}

export type TestVault = Checkout & {
  env: NodeJS.ProcessEnv
  remove: () => Promise<void>
}

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/

// With its own YAML reader: the app's would hide a mistake of the app
const parseFile = (text: string): VaultFile => {
  const [, yaml, body] = FRONTMATTER.exec(text) ?? []
  if (yaml === undefined) throw new Error('The file has no frontmatter.')

  return {
    frontmatter: parse(yaml) as Record<string, unknown>,
    body: body.trim(),
  }
}

const makeCheckout = (root: string, env: NodeJS.ProcessEnv): Checkout => {
  const textOf = (file: string) =>
    fs.readFileSync(path.join(root, file), 'utf8')
  const write = (file: string, text: string) =>
    fs.writeFileSync(path.join(root, file), text)
  const git = (...args: string[]): string =>
    execFileSync('git', args, {
      cwd: root,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()

  return {
    root,
    git,
    has: (file) => fs.existsSync(path.join(root, file)),
    bytes: (file) => fs.readFileSync(path.join(root, file)),
    read: (file) => parseFile(textOf(file)),
    write,
    setBody: (file, body) => {
      const [, yaml] = FRONTMATTER.exec(textOf(file)) ?? []
      write(file, `---\n${yaml}\n---\n\n${body}\n`)
    },
    commitAll: (message) => {
      git('add', '--all')
      git('commit', '--message', message)
    },
  }
}

// A bare repository as the remote, and the same vault on another computer
export const makeOther = (vault: TestVault): Checkout => {
  const base = path.dirname(vault.root)
  const remote = path.join(base, 'remote.git')
  const root = path.join(base, 'other')

  vault.git('init', '--bare', remote)
  vault.git('remote', 'add', 'origin', remote)
  vault.git('push', '--set-upstream', 'origin', 'main')
  vault.git('clone', remote, root)

  return makeCheckout(root, vault.env)
}

// The sample vault of `npm run seed`, in Git with one commit
export const makeVault = async (): Promise<TestVault> => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'devvault-e2e-'))
  const remove = async () => {
    assertTemporary(base)
    // Windows can keep a folder busy: rmSync would not try that again
    await fs.promises.rm(base, { recursive: true, force: true, maxRetries: 10 })
  }

  try {
    const root = path.join(base, 'vault')
    fs.mkdirSync(root)
    const env = testEnvironment(root, makeGitConfig(base))

    const checkout = makeCheckout(root, env)

    // A process of its own: `server-only` throws when a test imports it
    execFileSync(
      process.execPath,
      ['--import', 'tsx', '--conditions=react-server', 'scripts/seed-vault.ts'],
      { cwd: PROJECT_ROOT, env, stdio: 'pipe' },
    )
    checkout.git('init')
    checkout.commitAll('Seed the vault')

    return { ...checkout, env, remove }
  } catch (error) {
    await remove()
    throw error
  }
}
