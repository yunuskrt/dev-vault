import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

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

export const writeTextFile = async (
  root: string,
  relative: string,
  contents: string,
): Promise<void> => {
  const full = resolveInVault(root, relative)
  await fs.mkdir(path.dirname(full), { recursive: true })
  await fs.writeFile(full, withUnixLines(contents), 'utf8')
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
