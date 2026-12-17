import 'server-only'

import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

import { resolveInVault } from '@/lib/filesystem/paths'

export const withUnixLines = (text: string): string =>
  text.replace(/\r\n/g, '\n')

// CRLF becomes LF, or a file edited on Windows would not load as an item
export const readTextFile = async (
  root: string,
  relative: string,
): Promise<string> => {
  const raw = await fs.readFile(resolveInVault(root, relative), 'utf8')
  return withUnixLines(raw)
}

// Never committed or shown, so a crash can leave a draft here
export const DRAFTS_DIR = '.devvault/cache'

// What Windows says while another program has the file open
const BUSY_CODES = new Set(['EBUSY', 'EPERM', 'EACCES'])
const RENAME_TRIES = 10
const RENAME_WAIT_MS = 20

const codeOf = (error: unknown): string =>
  (error as NodeJS.ErrnoException).code ?? ''

// Null for a new file. A rename would replace even a read-only one
const writableMode = async (full: string): Promise<number | null> => {
  try {
    await fs.access(full, fs.constants.W_OK)
    return (await fs.stat(full)).mode
  } catch (error) {
    if (codeOf(error) === 'ENOENT') return null
    throw error
  }
}

const renameOver = async (draft: string, full: string): Promise<void> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fs.rename(draft, full)
    } catch (error) {
      if (attempt === RENAME_TRIES || !BUSY_CODES.has(codeOf(error))) {
        throw error
      }
      await wait(attempt * RENAME_WAIT_MS)
    }
  }
}

// Old or new text, never half: context/docs/code-notes.md § Saving a file
export const replaceFile = async (
  full: string,
  draft: string,
  contents: string,
): Promise<void> => {
  const mode = await writableMode(full)
  await fs.mkdir(path.dirname(full), { recursive: true })
  await fs.mkdir(path.dirname(draft), { recursive: true })

  try {
    await fs.writeFile(draft, contents, {
      encoding: 'utf8',
      flag: 'wx',
      // On the disk before the old text goes, or a power cut loses both
      flush: true,
    })
    if (mode !== null) await fs.chmod(draft, mode)
    await renameOver(draft, full)
  } catch (error) {
    await fs.rm(draft, { force: true }).catch(() => undefined)
    throw error
  }
}

export const writeTextFile = async (
  root: string,
  relative: string,
  contents: string,
): Promise<void> => {
  const full = resolveInVault(root, relative)
  const draft = resolveInVault(root, `${DRAFTS_DIR}/${randomUUID()}.tmp`)
  await replaceFile(full, draft, withUnixLines(contents))
}

export const ensureDir = async (
  root: string,
  relative: string,
): Promise<void> => {
  await fs.mkdir(resolveInVault(root, relative), { recursive: true })
}

// A missing file is not an error
export const removeFile = async (
  root: string,
  relative: string,
): Promise<void> => {
  await fs.rm(resolveInVault(root, relative), { force: true })
}

// Differs once a file is replaced, without reading its content
export const versionOf = ({
  size,
  mtimeMs,
}: {
  size: number
  mtimeMs: number
}): string => `${size}-${mtimeMs}`

// Null when it is gone, also since the vault was read
export const fileInfo = async (
  root: string,
  relative: string,
): Promise<{ size: number; version: string } | null> => {
  try {
    const stats = await fs.stat(resolveInVault(root, relative))
    return { size: stats.size, version: versionOf(stats) }
  } catch {
    return null
  }
}

export const fileModifiedAt = async (
  root: string,
  relative: string,
): Promise<string> => {
  const stats = await fs.stat(resolveInVault(root, relative))
  return stats.mtime.toISOString()
}
