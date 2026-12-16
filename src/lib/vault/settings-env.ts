import 'server-only'

import fs from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

import { SETTINGS_ENV_FILE } from '@/lib/messages'
import { settingsFolder } from '@/lib/vault/settings'

// Fills only what is unset: the terminal and `.env.local` win over it
export const loadSettingsEnv = (
  env: Record<string, string | undefined> = process.env,
): { warning: string | null; names: string[] } => {
  let values: Record<string, string | undefined>
  try {
    const file = path.join(settingsFolder(env), '.env')
    values = parseEnv(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    // Normal: most people set nothing by hand
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { warning: null, names: [] }
    }
    return {
      warning: `\`${SETTINGS_ENV_FILE}\` can't be read, so DevVault goes on without it.`,
      names: [],
    }
  }

  const names: string[] = []
  for (const [name, value] of Object.entries(values)) {
    // An empty one counts as set, as in Node and Next's own loading
    if (value === undefined || name in env) continue
    env[name] = value
    names.push(name)
  }
  return { warning: null, names }
}
