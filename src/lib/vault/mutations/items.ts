import 'server-only'

import { VaultError } from '@/lib/errors'
import { ITEM_CHANGED_MESSAGE } from '@/lib/messages'
import {
  assetPathFor,
  isAssetDirectory,
  TYPE_DIRECTORIES,
} from '@/lib/vault/layout'
import { scheduleCommitFor } from '@/lib/vault/mutations/auto-commit'
import {
  definedOnly,
  nowIso,
  queued,
  saveWithFreeId,
  validated,
  type MutationResult,
  type OpenVault,
} from '@/lib/vault/mutations/context'
import {
  assertWritable,
  describeMissing,
  movePath,
  removePaths,
  stage,
} from '@/lib/vault/mutations/git-steps'
import { readVault } from '@/lib/vault/reader'
import {
  directoryOf,
  newItemPath,
  renamedItemPath,
  serializeItem,
  takenNames,
  writeItem,
  writeNewItem,
} from '@/lib/vault/writer'
import type { Item, ItemTypeId } from '@/types/vault'

// Not derived from `Item`: `Omit` on a union drops `content` and `url`
export type NewItemInput = {
  type: ItemTypeId
  title: string
  description?: string
  collectionIds?: string[]
  tags?: string[]
  favorite?: boolean
  pinned?: boolean
  content?: string
  language?: string
  url?: string
  fileName?: string
}

// `type` can't change: it would move the file and need other fields
export type ItemPatch = Partial<Omit<NewItemInput, 'type'>>

// What new items know of the vault, kept up to date as each is saved
type KnownNames = {
  ids: Set<string>
  // On disk, in lower case, per directory. Read when first needed
  names: Map<string, Set<string>>
}

const readKnownNames = async (root: string): Promise<KnownNames> => {
  const { items } = await readVault(root)
  return { ids: new Set(items.map(({ id }) => id)), names: new Map() }
}

const namesIn = async (
  root: string,
  known: KnownNames,
  directory: string,
): Promise<Set<string>> => {
  const cached = known.names.get(directory)
  if (cached) return cached

  const names = await takenNames(root, directory)
  known.names.set(directory, names)
  return names
}

// Writes the file only. The caller stages it and schedules the commit
const writeItemFile = async (
  { root, git }: OpenVault,
  input: NewItemInput,
  known: KnownNames,
): Promise<{ item: Item; path: string }> => {
  const { type, title, fileName } = input
  const directory = TYPE_DIRECTORIES[type]

  // Has no next name to try: context/docs/code-notes.md § Slugs
  const isBinary = isAssetDirectory(directory)
  const names = isBinary
    ? new Set<string>()
    : await namesIn(root, known, directory)

  const timestamp = nowIso()

  // The id never changes again, even when the title does
  const saveAs = async (
    id: string,
  ): Promise<{ item: Item; path: string } | null> => {
    const item = validated({
      collectionIds: [],
      tags: [],
      favorite: false,
      pinned: false,
      ...definedOnly(input),
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
    } as Item)

    const path = newItemPath(type, id, fileName)

    // Its file can be missing: git-vault-notes.md § Unreadable files
    await assertWritable(git, [path])

    if (await writeNewItem(root, item, path)) return { item, path }
    if (!isBinary) return null

    throw new VaultError(
      'ITEM_EXISTS',
      `An item already describes the file \`${fileName}\`. Rename the file, or edit the existing item.`,
    )
  }

  const saved = await saveWithFreeId(title, known.ids, names, saveAs)
  known.ids.add(saved.item.id)
  if (!isBinary) names.add(`${saved.item.id}.md`)

  return saved
}

export const addItem = async (
  vault: OpenVault,
  input: NewItemInput,
): Promise<MutationResult<Item>> => {
  const known = await readKnownNames(vault.root)
  const { item, path } = await writeItemFile(vault, input, known)

  await stage(vault.git, [path])
  scheduleCommitFor(vault, 'Add', item.type, item.title)

  return { data: item, paths: [path], commit: null }
}

export const createItem = async (
  input: NewItemInput,
): Promise<MutationResult<Item>> => queued((vault) => addItem(vault, input))

export type ItemsOutcome = { item: Item } | { error: unknown }

// Reads the vault once, so a batch costs little more than one item
export const createItems = async (
  inputs: readonly NewItemInput[],
): Promise<ItemsOutcome[]> =>
  queued(async (vault) => {
    const known = await readKnownNames(vault.root)
    const outcomes: ItemsOutcome[] = []
    const paths: string[] = []

    for (const input of inputs) {
      try {
        const { item, path } = await writeItemFile(vault, input, known)
        outcomes.push({ item })
        paths.push(path)
        scheduleCommitFor(vault, 'Add', item.type, item.title)
      } catch (error) {
        outcomes.push({ error })
      }
    }

    await stage(vault.git, paths)
    return outcomes
  })

// An unchanged item isn't written, so a save without edits gives no diff
const changeItem = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
  patch: ItemPatch,
  revision?: string,
): Promise<MutationResult<Item>> => {
  const vault = await readVault(root)

  const current = vault.items.find((item) => item.id === id)
  const currentPath = vault.itemPaths.get(id)

  if (!current || !currentPath) {
    throw await describeMissing(git, id, 'item')
  }

  if (revision !== undefined && vault.itemRevisions.get(id) !== revision) {
    throw new VaultError('ITEM_CHANGED', ITEM_CHANGED_MESSAGE)
  }

  const candidate = validated({
    ...current,
    ...definedOnly(patch),
    id: current.id,
    type: current.type,
    createdAt: current.createdAt,
  } as Item)

  // The user may have named the file, so only a new title renames it
  const nextPath =
    candidate.title === current.title
      ? null
      : renamedItemPath(
          candidate,
          currentPath,
          await takenNames(root, directoryOf(currentPath), currentPath),
        )

  if (serializeItem(candidate) === serializeItem(current) && !nextPath) {
    // A write here would change `updatedAt` for nothing
    return { data: current, paths: [], commit: null }
  }

  // After the check above, so only a real change can be refused
  await assertWritable(git, [currentPath])

  const { favorite, pinned } = current
  const isEdited =
    serializeItem({ ...candidate, favorite, pinned }) !== serializeItem(current)

  // A favorite or a pin isn't an edit, so the item keeps its date
  const item = isEdited
    ? validated({ ...candidate, updatedAt: nowIso() })
    : candidate

  // Moved first, or the old path would be left with the new content
  if (nextPath) await movePath(root, git, currentPath, nextPath)

  const path = nextPath ?? currentPath
  await writeItem(root, item, path)

  // Not the old path: git-vault-notes.md § Staging and renames
  await stage(git, [path])

  const touched = nextPath ? [currentPath, nextPath] : [path]

  scheduleCommitFor({ root, autoCommit }, 'Update', item.type, item.title)

  return { data: item, paths: touched, commit: null }
}

export const updateItem = async (
  id: string,
  patch: ItemPatch,
  // The file's hash when the form opened. Left out, the save goes through
  revision?: string,
): Promise<MutationResult<Item>> =>
  queued((vault) => changeItem(vault, id, patch, revision))

// Deletes an image or file together with its `.md` file
const removeItem = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
  revision?: string,
): Promise<MutationResult<{ id: string }>> => {
  const vault = await readVault(root)

  const item = vault.items.find((entry) => entry.id === id)
  const path = vault.itemPaths.get(id)

  if (!item || !path) {
    throw await describeMissing(git, id, 'item')
  }

  if (revision !== undefined && vault.itemRevisions.get(id) !== revision) {
    throw new VaultError('ITEM_CHANGED', ITEM_CHANGED_MESSAGE)
  }

  const assetPath = assetPathFor(item.type, path)

  const paths = assetPath ? [path, assetPath] : [path]

  // A delete would drop the other computer's version without asking
  await assertWritable(git, paths)

  await removePaths(root, git, paths)
  scheduleCommitFor({ root, autoCommit }, 'Delete', item.type, item.title)

  return { data: { id }, paths, commit: null }
}

// Queued, or a save that has read the item already would write it back
export const deleteItem = async (
  id: string,
  // As for `updateItem`: left out, the delete goes through
  revision?: string,
): Promise<MutationResult<{ id: string }>> =>
  queued((vault) => removeItem(vault, id, revision))

// Takes the value, so two quick clicks end on the last one
export const setItemFlag = async (
  id: string,
  flag: 'favorite' | 'pinned',
  value: boolean,
): Promise<MutationResult<Item>> => updateItem(id, { [flag]: value })
