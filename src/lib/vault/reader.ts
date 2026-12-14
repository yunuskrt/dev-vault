import 'server-only'

import { YAMLParseError } from 'yaml'

import { fileModifiedAt, readTextFile } from '@/lib/filesystem/read-write'
import { isMarkdown, walkVault } from '@/lib/filesystem/walk'
import { parseFrontmatter } from '@/lib/markdown/frontmatter'
import {
  COLLECTIONS_DIR,
  TYPE_DIRECTORIES,
  assetPathFor,
  isAssetDirectory,
  topLevelDirectory,
  typeForPath,
} from '@/lib/vault/layout'
import { revisionOf } from '@/lib/vault/revision'
import {
  collectionFrontmatterSchema,
  describeValidationError,
  itemFrontmatterSchema,
  toCollection,
  toItem,
} from '@/lib/vault/schema'
import type { Collection, Item } from '@/types/vault'

// One bad file must not hide the vault, so it goes into `errors`

export type VaultLoadError = {
  // A path inside the vault, so it is safe to show
  path: string
  message: string
}

export type VaultLoadResult = {
  items: Item[]
  collections: Collection[]
  errors: VaultLoadError[]
  // The path can't be worked out from the id: a new title renames the file
  itemPaths: ReadonlyMap<string, string>
  collectionPaths: ReadonlyMap<string, string>
  // By item id, and only when the file exists
  assetPaths: ReadonlyMap<string, string>
  // By item id: a save checks it, so a change made elsewhere isn't lost
  itemRevisions: ReadonlyMap<string, string>
}

// These messages hold absolute paths, which must not reach the browser
const readErrorMessage = (error: unknown): string =>
  error instanceof YAMLParseError
    ? `frontmatter is not valid YAML: ${error.message.split('\n')[0]}`
    : 'could not be read'

export const readVault = async (root: string): Promise<VaultLoadResult> => {
  const allFiles = await walkVault(root)
  const existing = new Set(allFiles)
  const files = allFiles.filter(isMarkdown)

  const items: Item[] = []
  const collections: Collection[] = []
  const errors: VaultLoadError[] = []

  const itemPathsById = new Map<string, string>()
  const collectionPathsById = new Map<string, string>()
  const assetPathsById = new Map<string, string>()
  const revisionsById = new Map<string, string>()

  // An uploaded `readme.md` has its own `readme.md.md`, which is the item
  const isAsset = (file: string): boolean =>
    isAssetDirectory(topLevelDirectory(file)) && existing.has(`${file}.md`)

  const itemFiles = files.filter(
    (file) => typeForPath(file) !== undefined && !isAsset(file),
  )
  const collectionFiles = files.filter(
    (file) => topLevelDirectory(file) === COLLECTIONS_DIR,
  )

  for (const file of itemFiles) {
    try {
      const raw = await readTextFile(root, file)
      const { data, body } = parseFrontmatter(raw)
      const parsed = itemFrontmatterSchema.safeParse(data)

      if (!parsed.success) {
        errors.push({
          path: file,
          message: describeValidationError(parsed.error),
        })
        continue
      }

      // One of the two was edited by hand, and choosing would move the item
      const expected = TYPE_DIRECTORIES[parsed.data.type]
      if (topLevelDirectory(file) !== expected) {
        errors.push({
          path: file,
          message: `type \`${parsed.data.type}\` belongs in \`${expected}/\`, not \`${topLevelDirectory(file)}/\``,
        })
        continue
      }

      const item = toItem(parsed.data, body)
      const claimed = itemPathsById.get(item.id)

      // Reported, because choosing one would hide a file the user still has
      if (claimed) {
        errors.push({
          path: file,
          message: `duplicate id \`${item.id}\`, already claimed by \`${claimed}\``,
        })
        continue
      }

      itemPathsById.set(item.id, file)
      revisionsById.set(item.id, revisionOf(raw))
      items.push(item)

      const assetPath = assetPathFor(item.type, file)
      if (assetPath && existing.has(assetPath)) {
        assetPathsById.set(item.id, assetPath)
      }
    } catch (error) {
      errors.push({ path: file, message: readErrorMessage(error) })
    }
  }

  // Not stored, or every item save would rewrite its collections too
  const newestMemberByCollection = new Map<string, string>()
  for (const item of items) {
    for (const collectionId of item.collectionIds) {
      const current = newestMemberByCollection.get(collectionId)
      if (!current || item.updatedAt > current) {
        newestMemberByCollection.set(collectionId, item.updatedAt)
      }
    }
  }

  for (const file of collectionFiles) {
    try {
      const { data, body } = parseFrontmatter(await readTextFile(root, file))
      const parsed = collectionFrontmatterSchema.safeParse(data)

      if (!parsed.success) {
        errors.push({
          path: file,
          message: describeValidationError(parsed.error),
        })
        continue
      }

      const claimed = collectionPathsById.get(parsed.data.id)
      if (claimed) {
        errors.push({
          path: file,
          message: `duplicate id \`${parsed.data.id}\`, already claimed by \`${claimed}\``,
        })
        continue
      }

      // An empty collection uses the time of its own file
      const updatedAt =
        newestMemberByCollection.get(parsed.data.id) ??
        (await fileModifiedAt(root, file))

      collectionPathsById.set(parsed.data.id, file)
      collections.push(toCollection(parsed.data, body, updatedAt))
    } catch (error) {
      errors.push({ path: file, message: readErrorMessage(error) })
    }
  }

  return {
    items,
    collections,
    errors,
    itemPaths: itemPathsById,
    collectionPaths: collectionPathsById,
    assetPaths: assetPathsById,
    itemRevisions: revisionsById,
  }
}
