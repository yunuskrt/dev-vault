import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'
import { isAssetDirectory } from '@/lib/vault/layout'
import { slugify } from '@/lib/vault/writer'

// Names come from uploads and paths from URLs, so neither can be trusted

// Cleans the extension too, which could hold `.png/../../evil`
export const safeAssetName = (rawName: string): string => {
  const base = path.basename(rawName.replace(/\\/g, '/'))
  const extension = path.extname(base)
  const stem = extension ? base.slice(0, -extension.length) : base

  const safeStem = slugify(stem)
  const safeExtension = slugify(extension)

  return safeExtension ? `${safeStem}.${safeExtension}` : safeStem
}

// In lower case: macOS and Windows see `A.txt` and `a.txt` as one file
export const assetNames = async (
  root: string,
  directory: string,
): Promise<Set<string>> => {
  const names = await fs
    .readdir(resolveInVault(root, directory))
    // The folder comes with the first file
    .catch(() => [] as string[])

  return new Set(names.map((name) => name.toLowerCase()))
}

// The number goes before the extension, which sets the content type
export const uniqueAssetName = (
  name: string,
  taken: (candidate: string) => boolean,
): string => {
  if (!taken(name)) return name

  const extension = path.extname(name)
  const stem = extension ? name.slice(0, -extension.length) : name

  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${stem}-${suffix}${extension}`
    if (!taken(candidate)) return candidate
  }
}

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json',
  '.csv': 'text/csv; charset=utf-8',
  '.zip': 'application/zip',
}

// An unknown type is downloaded, not shown
export const contentTypeFor = (name: string): string =>
  CONTENT_TYPES[path.extname(name).toLowerCase()] ?? 'application/octet-stream'

// Three checks, all needed: context/docs/code-notes.md § Serving assets
export const resolveAssetPath = async (
  root: string,
  segments: string[],
): Promise<string> => {
  const relative = segments.join('/')

  // The only folders that may be served over HTTP
  if (!isAssetDirectory(segments[0] ?? '')) {
    throw new VaultError('PATH_ESCAPE', 'That file is not available.')
  }

  const absolute = resolveInVault(root, relative)

  let real: string
  try {
    real = await fs.realpath(absolute)
  } catch {
    throw new VaultError('ASSET_NOT_FOUND', 'That file is not available.')
  }

  const realRoot = await fs.realpath(root)
  if (real !== realRoot && !real.startsWith(realRoot + path.sep)) {
    throw new VaultError('PATH_ESCAPE', 'That file is not available.')
  }

  const stats = await fs.stat(real)
  if (!stats.isFile()) {
    throw new VaultError('ASSET_NOT_FOUND', 'That file is not available.')
  }

  return real
}
