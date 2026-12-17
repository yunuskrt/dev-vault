import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const PROJECT_ROOT = path.resolve(__dirname, '../..')

// Nothing listens here, so a forgotten request can't reach OpenAI
const NO_OPENAI = 'http://127.0.0.1:9/v1'

const TEMP_ROOT = fs.realpathSync(os.tmpdir())

// The last guard before anything is written: never the user's own vault
export const assertTemporary = (folder: string): void => {
  const inside = path.relative(TEMP_ROOT, fs.realpathSync(folder))
  if (inside === '' || inside.startsWith('..') || path.isAbsolute(inside)) {
    throw new Error(`Refused: ${folder} isn't in the temp folder.`)
  }
}

// Git for Windows turns `autocrlf` on, and the tests compare whole files
const GIT_CONFIG = `[user]
  name = E2E Tester
  email = e2e@example.com
[init]
  defaultBranch = main
[core]
  autocrlf = false
[credential]
  helper =
`

export const makeGitConfig = (base: string): string => {
  const file = path.join(base, 'gitconfig')
  fs.writeFileSync(file, GIT_CONFIG)
  return file
}

// A variable left out here would come from .env.local: the real vault
export const testEnvironment = (
  vaultRoot: string,
  gitConfig: string,
): NodeJS.ProcessEnv => {
  assertTemporary(vaultRoot)

  const inherited = Object.entries(process.env).filter(
    ([name]) => !/^(GIT_|OPENAI_|DEVVAULT_|SSH_ASKPASS)/.test(name),
  )

  return {
    ...Object.fromEntries(inherited),
    NODE_ENV: 'production',
    // The app writes dates in the time zone of its computer
    TZ: 'UTC',
    DEVVAULT_PATH: vaultRoot,
    // Or the app could open the vault this computer remembers
    DEVVAULT_HOME: path.join(path.dirname(vaultRoot), 'devvault-home'),
    OPENAI_API_KEY: '',
    OPENAI_BASE_URL: NO_OPENAI,
    GIT_CONFIG_GLOBAL: gitConfig,
    GIT_CONFIG_NOSYSTEM: '1',
  }
}
