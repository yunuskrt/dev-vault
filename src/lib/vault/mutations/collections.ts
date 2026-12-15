import 'server-only'

import { VaultError } from '@/lib/errors'
import { COLLECTIONS_DIR, collectionFilePath } from '@/lib/vault/layout'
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
  removePaths,
  stage,
} from '@/lib/vault/mutations/git-steps'
import { readVault } from '@/lib/vault/reader'
import {
  takenNames,
  writeCollection,
  writeItem,
  writeNewCollection,
} from '@/lib/vault/writer'
import type { Collection, Item } from '@/types/vault'

export type NewCollectionInput = { name: string; description?: string }

const COLLECTION_EXISTS_MESSAGE = 'A collection with that name already exists.'

// Letter case doesn't count, accents do
const isSameName = (a: string, b: string): boolean =>
  a.trim().localeCompare(b.trim(), 'en', { sensitivity: 'accent' }) === 0

const assertFreeName = (
  collections: readonly Collection[],
  name: string,
  exceptId?: string,
): void => {
  const taken = collections.some(
    (collection) =>
      collection.id !== exceptId && isSameName(collection.name, name),
  )
  if (taken)
    throw new VaultError('COLLECTION_EXISTS', COLLECTION_EXISTS_MESSAGE)
}

export const createCollection = async (
  input: NewCollectionInput,
): Promise<MutationResult<Collection>> =>
  queued((vault) => addCollection(vault, input))

const addCollection = async (
  { root, git, autoCommit }: OpenVault,
  input: NewCollectionInput,
): Promise<MutationResult<Collection>> => {
  const vault = await readVault(root)
  assertFreeName(vault.collections, input.name)

  const saveAs = async (
    id: string,
  ): Promise<{ collection: Collection; path: string } | null> => {
    const collection: Collection = {
      id,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      // Only for the type. The real value comes from the items on each read
      updatedAt: nowIso(),
    }
    const path = collectionFilePath(id)

    await assertWritable(git, [path])
    const isSaved = await writeNewCollection(root, collection, path)
    return isSaved ? { collection, path } : null
  }

  const { collection, path } = await saveWithFreeId(
    input.name,
    new Set(vault.collections.map(({ id }) => id)),
    await takenNames(root, COLLECTIONS_DIR),
    saveAs,
  )
  await stage(git, [path])
  scheduleCommitFor({ root, autoCommit }, 'Add', 'collection', collection.name)

  return { data: collection, paths: [path], commit: null }
}

type CollectionPatch = { name?: string; description?: string }

export const updateCollection = async (
  id: string,
  patch: CollectionPatch,
): Promise<MutationResult<Collection>> =>
  queued((vault) => changeCollection(vault, id, patch))

const changeCollection = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
  patch: CollectionPatch,
): Promise<MutationResult<Collection>> => {
  const vault = await readVault(root)

  const current = vault.collections.find((collection) => collection.id === id)
  const currentPath = vault.collectionPaths.get(id)

  if (!current || !currentPath) {
    throw await describeMissing(git, id, 'collection')
  }

  // Two of one name, written by hand, can still be edited
  if (patch.name !== undefined && !isSameName(patch.name, current.name)) {
    assertFreeName(vault.collections, patch.name, id)
  }

  // An empty description is none, so the form can clear it
  const { description, ...merged } = { ...current, ...definedOnly(patch) }
  const collection: Collection = description
    ? { ...merged, description }
    : merged

  // Named after its id, so a new name never moves the file
  if (
    collection.name === current.name &&
    collection.description === current.description
  ) {
    return { data: current, paths: [], commit: null }
  }

  await assertWritable(git, [currentPath])

  const path = await writeCollection(root, collection, currentPath)
  await stage(git, [path])
  scheduleCommitFor(
    { root, autoCommit },
    'Update',
    'collection',
    collection.name,
  )

  return { data: collection, paths: [path], commit: null }
}

type DeletedCollection = { id: string; itemsUpdated: number }

// Queued, or an item saved meanwhile could be written over
export const deleteCollection = async (
  id: string,
): Promise<MutationResult<DeletedCollection>> =>
  queued((vault) => removeCollection(vault, id))

// Items hold the membership, so each of them is rewritten too
const removeCollection = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
): Promise<MutationResult<DeletedCollection>> => {
  const vault = await readVault(root)

  const collection = vault.collections.find((entry) => entry.id === id)
  const path = vault.collectionPaths.get(id)

  if (!collection || !path) {
    throw await describeMissing(git, id, 'collection')
  }

  const members = vault.items.filter((item) => item.collectionIds.includes(id))

  // All checked first, or a late conflict would leave half of it done
  await assertWritable(git, [
    path,
    ...members.flatMap((member) => vault.itemPaths.get(member.id) ?? []),
  ])

  // First, so a removal that Git refuses leaves the items untouched
  await removePaths(root, git, [path])

  const updatedPaths: string[] = []

  for (const member of members) {
    const memberPath = vault.itemPaths.get(member.id)
    if (!memberPath) continue

    const next = validated({
      ...member,
      collectionIds: member.collectionIds.filter((entry) => entry !== id),
      updatedAt: nowIso(),
    } as Item)

    await writeItem(root, next, memberPath)
    updatedPaths.push(memberPath)
  }

  await stage(git, updatedPaths)
  scheduleCommitFor(
    { root, autoCommit },
    'Delete',
    'collection',
    collection.name,
  )

  return {
    data: { id, itemsUpdated: members.length },
    paths: [path, ...updatedPaths],
    commit: null,
  }
}
