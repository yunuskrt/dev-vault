import 'server-only'

import { cache } from 'react'

import { byUpdatedAtDesc } from '@/lib/sort-utils'
import { resolveVaultPath } from '@/lib/vault/config'
import { readVault, type VaultLoadResult } from '@/lib/vault/reader'
import type { Collection, Item } from '@/types/vault'

// Cached per request only, so an edit on disk shows up on reload
export const loadVault = cache(async (): Promise<VaultLoadResult> => {
  const root = await resolveVaultPath()
  const result = await readVault(root)

  if (result.errors.length > 0) {
    console.error(
      `[devvault] ${result.errors.length} file(s) could not be loaded:\n${result.errors
        .map((error) => `  ${error.path}: ${error.message}`)
        .join('\n')}`,
    )
  }

  return result
})

// Built once per request, so a lookup doesn't scan every item again
export type VaultIndex = {
  collectionsById: ReadonlyMap<string, Collection>
  itemsByCollection: ReadonlyMap<string, Item[]>
}

export const loadVaultIndex = cache(async (): Promise<VaultIndex> => {
  const { items, collections } = await loadVault()

  const itemsByCollection = items.reduce<Map<string, Item[]>>((index, item) => {
    for (const collectionId of item.collectionIds) {
      const existing = index.get(collectionId)

      if (existing) {
        existing.push(item)
      } else {
        index.set(collectionId, [item])
      }
    }

    return index
  }, new Map())

  return {
    collectionsById: new Map(
      collections.map((collection) => [collection.id, collection]),
    ),
    itemsByCollection,
  }
})

const NO_ITEMS: readonly Item[] = []

export const findCollection = async (
  id: string,
): Promise<Collection | undefined> =>
  (await loadVaultIndex()).collectionsById.get(id)

export const getAllCollectionIds = async (): Promise<string[]> => [
  ...(await loadVaultIndex()).collectionsById.keys(),
]

// Sorts a copy, because the whole request shares the loaded array
export const topCollectionsByRecency = async (
  limit: number,
): Promise<readonly Collection[]> =>
  [...(await loadVault()).collections].sort(byUpdatedAtDesc).slice(0, limit)

// The shared array itself, so copy it before sorting
export const getItemsInCollection = async (
  collectionId: string,
): Promise<readonly Item[]> =>
  (await loadVaultIndex()).itemsByCollection.get(collectionId) ?? NO_ITEMS
