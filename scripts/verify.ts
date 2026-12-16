// Runs every check, unless this same code has passed them already

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { fingerprint } from './fingerprint'

const ROOT = path.resolve(__dirname, '..')
// Ignored by Git, and gone after a clean install
const PASSED = path.join(ROOT, 'node_modules/.cache/devvault/verified.json')

const passedBefore = (code: string): string | null => {
  try {
    const saved: unknown = JSON.parse(fs.readFileSync(PASSED, 'utf8'))
    const { code: passed, at } = saved as { code?: string; at?: string }
    return passed === code && at ? at : null
  } catch {
    return null
  }
}

const run = (command: string, ...args: string[]): boolean => {
  const isWindows = process.platform === 'win32'
  const { status } = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    // Windows starts npm only through a shell
    shell: isWindows,
  })
  return status === 0
}

const main = (): number => {
  const code = fingerprint(ROOT)
  const at = passedBefore(code)

  if (at && !process.argv.includes('--force')) {
    console.log(`✓ Nothing has changed since every check passed at ${at}.`)
    console.log('  To run them anyway: npm run verify -- --force')
    return 0
  }

  console.log('Running every check.')
  fs.rmSync(PASSED, { force: true })
  // `check` has just built the app, so `test:e2e` needn't do it again
  if (!run('npm', 'run', 'check')) return 1
  if (!run('npx', 'playwright', 'test')) return 1

  if (fingerprint(ROOT) !== code) {
    console.error('✗ The code changed during the checks. Run them again.')
    return 1
  }

  fs.mkdirSync(path.dirname(PASSED), { recursive: true })
  const saved = { code, at: new Date().toISOString() }
  fs.writeFileSync(PASSED, `${JSON.stringify(saved)}\n`)
  console.log('✓ Every check passed.')
  return 0
}

process.exitCode = main()
