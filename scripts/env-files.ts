import fs from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

// The files `next build` reads: none of their values may reach the package
const ENV_FILES = [
  '.env',
  '.env.local',
  '.env.production',
  '.env.production.local',
]

export const readEnvFiles = (root: string): Record<string, string> => {
  const values: Record<string, string> = {}
  for (const file of ENV_FILES) {
    const full = path.join(root, file)
    if (!fs.existsSync(full)) continue
    for (const [name, value] of Object.entries(
      parseEnv(fs.readFileSync(full, 'utf8')),
    )) {
      if (value !== undefined) values[name] = value
    }
  }
  return values
}
