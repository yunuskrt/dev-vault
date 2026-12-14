import 'server-only'

import fs from 'node:fs/promises'

import { resolveInVault } from '@/lib/filesystem/paths'
import { removeFile, writeTextFile } from '@/lib/filesystem/read-write'
import { serializeFrontmatter } from '@/lib/markdown/frontmatter'
import {
  TYPE_DIRECTORIES,
  collectionFilePath,
  itemFilePath,
} from '@/lib/vault/layout'
import {
  itemBody,
  toCollectionFrontmatter,
  toItemFrontmatter,
} from '@/lib/vault/schema'
import type { Collection, Item, ItemTypeId } from '@/types/vault'

// Files only, no Git: `mutations.ts` decides what Git is told afterwards

// Gives only `[a-z0-9-]`, so a title can never form a path
export const slugify = (title: string): string => {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')

  // An empty slug would give `.md`: context/docs/code-notes.md § Slugs
  return slug || 'item'
}

// `taken` must use its argument: context/docs/code-notes.md § Slugs
export const uniqueSlug = (
  title: string,
  taken: (candidate: string) => boolean,
): string => {
  const base = slugify(title)
  if (!taken(base)) return base

  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}-${suffix}`
    if (!taken(candidate)) return candidate
  }
}

// The user may have moved the file to a subfolder, and a rename keeps it
const directoryOf = (path: string): string => {
  const slash = path.lastIndexOf('/')
  return slash === -1 ? '' : path.slice(0, slash)
}

// An image or file item is named after its asset, to sit beside it
export const newItemPath = (
  type: ItemTypeId,
  slug: string,
  fileName?: string,
): string => itemFilePath(type, slug, fileName)

// Null when the file should stay where it is
export const renamedItemPath = (
  item: Item,
  currentPath: string,
  taken: (candidate: string) => boolean,
): string | null => {
  if (item.type === 'image' || item.type === 'file') return null

  const directory = directoryOf(currentPath) || TYPE_DIRECTORIES[item.type]
  const currentBase = currentPath.slice(currentPath.lastIndexOf('/') + 1)

  const slug = uniqueSlug(item.title, (candidate) => {
    const path = `${directory}/${candidate}.md`
    return path !== currentPath && taken(path)
  })

  const next = `${directory}/${slug}.md`
  return next === currentPath || `${slug}.md` === currentBase ? null : next
}

export const serializeItem = (item: Item): string =>
  serializeFrontmatter(toItemFrontmatter(item), itemBody(item))

const serializeCollection = (collection: Collection): string =>
  serializeFrontmatter(
    toCollectionFrontmatter(collection),
    collection.description ?? '',
  )

// The path isn't always `<id>.md`, so the caller has to give it
export const writeItem = async (
  root: string,
  item: Item,
  path: string,
): Promise<string> => {
  await writeTextFile(root, path, serializeItem(item))
  return path
}

export const writeCollection = async (
  root: string,
  collection: Collection,
  path: string = collectionFilePath(collection.id),
): Promise<string> => {
  await writeTextFile(root, path, serializeCollection(collection))
  return path
}

export const vaultFileExists = async (
  root: string,
  path: string,
): Promise<boolean> => {
  try {
    await fs.access(resolveInVault(root, path))
    return true
  } catch {
    return false
  }
}

// For a vault without Git, or a file that Git doesn't track
export const moveFile = async (
  root: string,
  from: string,
  to: string,
): Promise<void> => {
  const target = resolveInVault(root, to)
  await fs.mkdir(resolveInVault(root, directoryOf(to) || '.'), {
    recursive: true,
  })
  await fs.rename(resolveInVault(root, from), target)
}

// A missing file is not an error
export const deleteFiles = async (
  root: string,
  paths: string[],
): Promise<void> => {
  for (const path of paths) {
    await removeFile(root, path)
  }
}
