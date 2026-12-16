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

export type TestVault = {
  root: string
  env: NodeJS.ProcessEnv
  git: (...args: string[]) => string
  has: (file: string) => boolean
  bytes: (file: string) => Buffer
  read: (file: string) => VaultFile
  remove: () => void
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

// The sample vault of `npm run seed`, in Git with one commit
export const makeVault = (): TestVault => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'devvault-e2e-'))
  const remove = () => {
    assertTemporary(base)
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 3 })
  }

  try {
    const root = path.join(base, 'vault')
    fs.mkdirSync(root)
    const env = testEnvironment(root, makeGitConfig(base))

    const git = (...args: string[]): string =>
      execFileSync('git', args, {
        cwd: root,
        env,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim()

    // A process of its own: `server-only` throws when a test imports it
    execFileSync(
      process.execPath,
      ['--import', 'tsx', '--conditions=react-server', 'scripts/seed-vault.ts'],
      { cwd: PROJECT_ROOT, env, stdio: 'pipe' },
    )
    git('init')
    git('add', '--all')
    git('commit', '--message', 'Seed the vault')

    return {
      root,
      env,
      git,
      has: (file) => fs.existsSync(path.join(root, file)),
      bytes: (file) => fs.readFileSync(path.join(root, file)),
      read: (file) => parseFile(fs.readFileSync(path.join(root, file), 'utf8')),
      remove,
    }
  } catch (error) {
    remove()
    throw error
  }
}
