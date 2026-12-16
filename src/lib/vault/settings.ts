import 'server-only'

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { z } from 'zod'

import { VaultError } from '@/lib/errors'
import { toAbsolutePath } from '@/lib/filesystem/paths'

// What belongs to this computer, so never in the vault

// Loose: a newer DevVault may have written keys that this one doesn't know
const settingsSchema = z.looseObject({
  vaultPath: z
    .string()
    // Our messages ask the user to correct it, and `~` is what people type
    .transform((typed) =>
      typed.startsWith('~') ? toAbsolutePath(typed) : typed,
    )
    .refine(path.isAbsolute)
    .optional(),
})

export type Settings = z.infer<typeof settingsSchema>

// Also the folder of `.env`, which settings-env.ts reads
export const settingsFolder = (
  env: Record<string, string | undefined> = process.env,
): string => env.DEVVAULT_HOME?.trim() || path.join(os.homedir(), '.devvault')

const settingsFile = (): string => path.join(settingsFolder(), 'settings.json')

const invalid = (reason: string): VaultError =>
  new VaultError(
    'SETTINGS_INVALID',
    `\`~/.devvault/settings.json\` ${reason}. Correct the file, or delete it and choose your vault again.`,
  )

export const readSettings = async (): Promise<Settings> => {
  let raw: string

  try {
    raw = await fs.readFile(settingsFile(), 'utf8')
  } catch (error) {
    // Normal before the first setup
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw invalid("can't be read")
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw invalid('is not valid JSON')
  }

  const result = settingsSchema.safeParse(parsed)
  if (!result.success) throw invalid('must hold `vaultPath` as a full path')

  return result.data
}

// Renamed into place, so a crash can't leave half a file
export const saveVaultPath = async (vaultPath: string): Promise<void> => {
  const settings = { ...(await readSettings()), vaultPath }
  const file = settingsFile()
  const draft = `${file}.${process.pid}.tmp`

  try {
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(draft, `${JSON.stringify(settings, null, 2)}\n`, 'utf8')
    await fs.rename(draft, file)
  } catch {
    await fs.rm(draft, { force: true }).catch(() => undefined)
    throw new VaultError(
      'SETTINGS_INVALID',
      "`~/.devvault/settings.json` can't be written, so DevVault can't remember your vault. Check that you may write there.",
    )
  }
}
