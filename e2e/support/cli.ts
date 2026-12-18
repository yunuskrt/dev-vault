import { execFileSync } from 'node:child_process'

import { PROJECT_ROOT } from './environment'

// The CLI from source, so a test needs no build of the package
export const runDevvault = (
  env: NodeJS.ProcessEnv,
  ...args: string[]
): string =>
  execFileSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--conditions=react-server',
      'src/cli/index.ts',
      ...args,
    ],
    // A hung command fails the test, not the whole run
    { cwd: PROJECT_ROOT, env, encoding: 'utf8', timeout: 30_000 },
  )
