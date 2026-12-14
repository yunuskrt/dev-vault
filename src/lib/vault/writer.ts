import 'server-only'

import fs from 'node:fs/promises'

import { resolveInVault } from '@/lib/filesystem/paths'
import {
  ensureDir,
  readTextFile,
  removeFile,
  withUnixLines,
  writeTextFile,
} from '@/lib/filesystem/read-write'
import {
  parseFrontmatter,
  serializeFrontmatter,
} from '@/lib/markdown/frontmatter'
import { TYPE_DIRECTORIES, itemFilePath } from '@/lib/vault/layout'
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
export const directoryOf = (path: string): string => {
  const slash = path.lastIndexOf('/')
  return slash === -1 ? '' : path.slice(0, slash)
}

// In lower case: macOS and Windows see `A.txt` and `a.txt` as one file
export const takenNames = async (
  root: string,
  directory: string,
  // The file that is about to get a new name
  except?: string,
): Promise<Set<string>> => {
  try {
    const names = await fs.readdir(resolveInVault(root, directory))
    return new Set(
      names
        .filter((name) => `${directory}/${name}` !== except)
        .map((name) => name.toLowerCase()),
    )
  } catch (error) {
    // The folder comes with the first file
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Set()
    throw error
  }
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
  taken: ReadonlySet<string>,
): string | null => {
  if (item.type === 'image' || item.type === 'file') return null

  const directory = directoryOf(currentPath) || TYPE_DIRECTORIES[item.type]
  const currentBase = currentPath.slice(currentPath.lastIndexOf('/') + 1)

  const slug = uniqueSlug(item.title, (candidate) =>
    taken.has(`${candidate}.md`),
  )

  const next = `${directory}/${slug}.md`
  return next === currentPath || `${slug}.md` === currentBase ? null : next
}

// The keys `toItemFrontmatter` writes. Any other key is the user's own
const ITEM_KEYS = new Set([
  'id',
  'title',
  'type',
  'description',
  'collections',
  'tags',
  'url',
  'fileName',
  'language',
  'favorite',
  'pinned',
  'createdAt',
  'updatedAt',
])

// What a file holds that `Item` doesn't: code-notes.md § Frontmatter
type KeptParts = {
  extra: Record<string, unknown>
  body: string
}

const keptParts = (raw: string): KeptParts => {
  const { data, body } = parseFrontmatter(raw)

  // `parseFrontmatter` gives a record, or `{}` when there is none
  const entries = Object.entries(data as Record<string, unknown>)

  return {
    extra: Object.fromEntries(entries.filter(([key]) => !ITEM_KEYS.has(key))),
    body,
  }
}

// These two types have no content, so their body is the user's text
const keepsFileBody = (item: Item): boolean =>
  item.type === 'url' || item.type === 'image'

// Unknown keys go after the known ones, in the order the file had them
export const serializeItem = (item: Item, kept?: KeptParts): string =>
  serializeFrontmatter(
    { ...toItemFrontmatter(item), ...kept?.extra },
    keepsFileBody(item) ? (kept?.body ?? '') : itemBody(item),
  )

const readKeptParts = async (
  root: string,
  path: string,
): Promise<KeptParts | undefined> => {
  try {
    return keptParts(await readTextFile(root, path))
  } catch (error) {
    // A new item has no file yet. Any other error stops the write
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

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
  const kept = await readKeptParts(root, path)
  await writeTextFile(root, path, serializeItem(item, kept))
  return path
}

export const writeCollection = async (
  root: string,
  collection: Collection,
  path: string,
): Promise<string> => {
  await writeTextFile(root, path, serializeCollection(collection))
  return path
}

// False when the name is already taken, and then nothing is written
export const writeNewFile = async (
  root: string,
  path: string,
  contents: Uint8Array | string,
): Promise<boolean> => {
  await ensureDir(root, directoryOf(path))

  try {
    await fs.writeFile(resolveInVault(root, path), contents, { flag: 'wx' })
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    // A full disk can leave half of it, and a failed cleanup hides nothing
    await removeFile(root, path).catch(() => undefined)
    throw error
  }
}

export const writeNewItem = (
  root: string,
  item: Item,
  path: string,
): Promise<boolean> =>
  writeNewFile(root, path, withUnixLines(serializeItem(item)))

export const writeNewCollection = (
  root: string,
  collection: Collection,
  path: string,
): Promise<boolean> =>
  writeNewFile(root, path, withUnixLines(serializeCollection(collection)))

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
