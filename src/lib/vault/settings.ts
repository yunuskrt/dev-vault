import 'server-only'

import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { z } from 'zod'

import { VaultError } from '@/lib/errors'
import { isSamePath, toAbsolutePath, uniquePaths } from '@/lib/filesystem/paths'
import { replaceFile } from '@/lib/filesystem/read-write'

// What belongs to this computer, so never in the vault

// `~` is what people type, and our messages ask the user to correct it
const fullPathSchema = z
  .string()
  .transform((typed) => (typed.startsWith('~') ? toAbsolutePath(typed) : typed))
  .refine(path.isAbsolute)

// Loose: a newer DevVault may have written keys that this one doesn't know
const settingsSchema = z.looseObject({
  // The open vault, which 0.3.0 and older read on their own
  vaultPath: fullPathSchema.optional(),
  vaults: z.array(z.looseObject({ path: fullPathSchema })).optional(),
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
  if (!result.success)
    throw invalid('must hold full paths in `vaultPath` and `vaults`')

  return result.data
}

// The open vault is listed too, also in a file of 0.3.0 or older
export const listedPaths = ({ vaultPath, vaults = [] }: Settings): string[] =>
  uniquePaths([
    ...vaults.map((vault) => vault.path),
    ...(vaultPath ? [vaultPath] : []),
  ])

const writeSettings = async (settings: Settings): Promise<void> => {
  const file = settingsFile()
  const draft = `${file}.${randomUUID()}.tmp`

  try {
    await replaceFile(file, draft, `${JSON.stringify(settings, null, 2)}\n`)
  } catch {
    throw new VaultError(
      'SETTINGS_INVALID',
      "`~/.devvault/settings.json` can't be written, so DevVault can't remember your vault. Check that you may write there.",
    )
  }
}

// Each vault once, keeping the keys a newer DevVault gave its entry
const toEntries = (
  settings: Settings,
  paths: readonly string[],
): NonNullable<Settings['vaults']> =>
  paths.map(
    (listed) =>
      settings.vaults?.find((vault) => isSamePath(vault.path, listed)) ?? {
        path: listed,
      },
  )

// Opens the vault and adds it to the list, where the one before stays
export const saveVaultPath = async (vaultPath: string): Promise<void> => {
  const settings = await readSettings()
  const paths = uniquePaths([...listedPaths(settings), vaultPath])

  await writeSettings({
    ...settings,
    vaultPath,
    vaults: toEntries(settings, paths),
  })
}

// Only off the list: the folder and its files stay
export const forgetVaultPath = async (forgotten: string): Promise<void> => {
  const settings = await readSettings()
  const paths = listedPaths(settings).filter(
    (listed) => !isSamePath(listed, forgotten),
  )

  await writeSettings({ ...settings, vaults: toEntries(settings, paths) })
}
