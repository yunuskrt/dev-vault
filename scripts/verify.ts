// Runs every check, unless this same code has passed them already

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { fingerprint } from './fingerprint'

const ROOT = path.resolve(__dirname, '..')
const SITE = path.join(ROOT, 'site')
// Ignored by Git, and gone after a clean install
const CACHE = path.join(ROOT, 'node_modules/.cache/devvault')

type Part = {
  name: string
  folders: string[]
  saved: string
  checks: () => boolean
}

const passedBefore = (saved: string, code: string): string | null => {
  try {
    const read: unknown = JSON.parse(fs.readFileSync(saved, 'utf8'))
    const { code: passed, at } = read as { code?: string; at?: string }
    return passed === code && at ? at : null
  } catch {
    return null
  }
}

const run = (folder: string, command: string, ...args: string[]): boolean => {
  const isWindows = process.platform === 'win32'
  const { status } = spawnSync(command, args, {
    cwd: folder,
    stdio: 'inherit',
    // Windows starts npm only through a shell
    shell: isWindows,
  })
  return status === 0
}

const PARTS: Part[] = [
  {
    name: 'the app',
    folders: [ROOT],
    saved: path.join(CACHE, 'verified.json'),
    // `check` has just built the app, so `test:e2e` needn't do it again
    checks: () =>
      run(ROOT, 'npm', 'run', 'check') &&
      run(ROOT, 'npx', 'playwright', 'test'),
  },
  {
    name: 'the website',
    // Its lint uses the app's comment rule
    folders: [SITE, path.join(ROOT, 'eslint-rules')],
    saved: path.join(CACHE, 'verified-site.json'),
    checks: () => run(SITE, 'npm', 'run', 'check'),
  },
]

type Outcome = 'skipped' | 'passed' | 'failed'

const codeOf = (folders: string[]): string =>
  folders.map((folder) => fingerprint(folder)).join(' ')

const verify = ({ name, folders, saved, checks }: Part): Outcome => {
  const code = codeOf(folders)
  const at = passedBefore(saved, code)

  if (at && !process.argv.includes('--force')) {
    console.log(`✓ Nothing in ${name} has changed since it passed at ${at}.`)
    return 'skipped'
  }

  console.log(`Running every check of ${name}.`)
  fs.rmSync(saved, { force: true })
  if (!checks()) return 'failed'

  if (codeOf(folders) !== code) {
    console.error(`✗ ${name} changed during the checks. Run them again.`)
    return 'failed'
  }

  fs.mkdirSync(path.dirname(saved), { recursive: true })
  fs.writeFileSync(
    saved,
    `${JSON.stringify({ code, at: new Date().toISOString() })}\n`,
  )
  console.log(`✓ Every check of ${name} passed.`)
  return 'passed'
}

const main = (): number => {
  // Before the app's checks, so a missing install doesn't wait minutes
  if (!fs.existsSync(path.join(SITE, 'node_modules'))) {
    console.error('✗ Run npm ci in site/ first.')
    return 1
  }

  const outcomes: Outcome[] = []
  for (const part of PARTS) {
    const outcome = verify(part)
    if (outcome === 'failed') return 1
    outcomes.push(outcome)
  }

  if (outcomes.includes('skipped')) {
    console.log('  To run them anyway: npm run verify -- --force')
  }
  return 0
}

process.exitCode = main()
