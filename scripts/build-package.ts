// Builds what the package ships: the CLI bundle and the app, no secrets

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { buildCli } from './build-cli'
import { readEnvFiles } from './env-files'
import { withoutBuildPath } from './package-checks'

const ROOT = path.resolve(__dirname, '..')

const BUILD_LIMIT_MS = 600_000

// Both hold the folder of the build: code-notes.md § The package
const WITH_BUILD_PATH = [
  '.next/required-server-files.js',
  '.next/required-server-files.json',
]

// Empty, not left out: @next/env keeps a variable that is already set
const withoutEnvFiles = (): NodeJS.ProcessEnv => {
  const names = Object.keys(readEnvFiles(ROOT))
  return {
    ...process.env,
    ...Object.fromEntries(names.map((name) => [name, ''])),
  }
}

const takeOutBuildPath = (): void => {
  for (const name of WITH_BUILD_PATH) {
    const file = path.join(ROOT, name)
    const text = fs.readFileSync(file, 'utf8')
    fs.writeFileSync(file, withoutBuildPath(text, ROOT))
  }
}

export const buildPackage = async (): Promise<void> => {
  await buildCli()

  const next = require.resolve('next/dist/bin/next', { paths: [ROOT] })
  const result = spawnSync(process.execPath, [next, 'build'], {
    cwd: ROOT,
    env: withoutEnvFiles(),
    stdio: 'inherit',
    timeout: BUILD_LIMIT_MS,
  })
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.signal ?? result.status
    throw new Error(`next build failed (${reason}).`)
  }
  takeOutBuildPath()
}

if (require.main === module) {
  buildPackage().catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
}
