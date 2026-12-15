// Built on the server, because the sidebar is a client component

import {
  ITEM_TYPE_IDS,
  ITEM_TYPE_META,
  getDominantTypeColor,
} from '@/lib/item-types'
import { collectionHref } from '@/lib/collection-href'
import { sortCollectionOptions } from '@/lib/collection-search'
import { loadVault, loadVaultIndex, topCollectionsByRecency } from '@/lib/vault'
import type {
  CollectionNavEntry,
  CollectionOption,
  PrimaryNavEntry,
  TypeNavEntry,
} from '@/types/dashboard'

export const SIDEBAR_COLLECTION_LIMIT = 3

export const getPrimaryNav = async (): Promise<PrimaryNavEntry[]> => {
  const { items } = await loadVault()

  return [
    {
      id: 'all',
      label: 'Dashboard',
      icon: 'dashboard',
      count: items.length,
      href: '/',
    },
    {
      id: 'favorites',
      label: 'Favorites',
      icon: 'favorites',
      count: items.filter((item) => item.favorite).length,
      href: '/favorites',
    },
  ]
}

export const getCollectionNav = async (): Promise<CollectionNavEntry[]> => {
  const collections = await topCollectionsByRecency(SIDEBAR_COLLECTION_LIMIT)
  const { itemsByCollection } = await loadVaultIndex()

  return collections.map((collection) => {
    const collectionItems = itemsByCollection.get(collection.id) ?? []

    return {
      id: collection.id,
      name: collection.name,
      color: getDominantTypeColor(collectionItems),
      count: collectionItems.length,
      href: collectionHref(collection.id),
    }
  })
}

export const getTypeNav = async (): Promise<TypeNavEntry[]> => {
  const { items } = await loadVault()

  return ITEM_TYPE_IDS.map((id) => ({
    id,
    label: ITEM_TYPE_META[id].label,
    count: items.filter((item) => item.type === id).length,
    href: `/items/${id}`,
  }))
}

// Costs no second read: the vault is cached for the request
export const getTypeNavEntry = async (
  id: string,
): Promise<TypeNavEntry | undefined> =>
  (await getTypeNav()).find((entry) => entry.id === id)

// Every collection, for the item forms. Only what they show is sent
export const getCollectionOptions = async (): Promise<CollectionOption[]> => {
  const { collections } = await loadVault()
  return sortCollectionOptions(
    collections.map(({ id, name }) => ({ id, name })),
  )
}
