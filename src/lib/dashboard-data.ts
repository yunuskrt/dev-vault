import {
  toDashboardCollection,
  toDashboardItem,
  type ItemAsset,
} from '@/lib/dashboard-mappers'
import {
  firstParam,
  paginate,
  type Page,
  type PageSize,
} from '@/lib/item-list-params'
import { sortItems, type ItemSortId } from '@/lib/item-sort'
import { DEFAULT_COLLECTION_SORT, sortCollections } from '@/lib/collection-sort'
import { fileInfo } from '@/lib/filesystem/read-write'
import { byUpdatedAtDesc } from '@/lib/sort-utils'
import {
  findCollection,
  loadVault,
  loadVaultIndex,
  topCollectionsByRecency,
} from '@/lib/vault'
import { resolveVaultPath } from '@/lib/vault/config'
import type {
  DashboardCollection,
  DashboardItem,
  DashboardStat,
  ItemSearchParams,
} from '@/types/dashboard'
import type { Collection, Item, ItemTypeId } from '@/types/vault'

const RECENT_ITEM_LIMIT = 10
const RECENT_COLLECTION_LIMIT = 4

const findAsset = async (
  root: string,
  path: string | undefined,
): Promise<ItemAsset | undefined> => {
  if (path === undefined) return undefined

  const info = await fileInfo(root, path)
  return info ? { path, ...info } : undefined
}

// Loads the index once for the whole list, not once for each item
const toDashboardItems = async (
  source: readonly Item[],
  now: number,
): Promise<DashboardItem[]> => {
  const { itemPaths, assetPaths, itemRevisions } = await loadVault()
  const { collectionsById } = await loadVaultIndex()
  const root = await resolveVaultPath()

  return Promise.all(
    source.map(async (item) =>
      toDashboardItem(item, now, collectionsById, {
        path: itemPaths.get(item.id) ?? '',
        asset: await findAsset(root, assetPaths.get(item.id)),
        revision: itemRevisions.get(item.id) ?? '',
      }),
    ),
  )
}

const toDashboardCollections = async (
  source: readonly Collection[],
  now: number,
): Promise<DashboardCollection[]> => {
  const { itemsByCollection } = await loadVaultIndex()
  return source.map((collection) =>
    toDashboardCollection(
      collection,
      now,
      itemsByCollection.get(collection.id) ?? [],
    ),
  )
}

export const getDashboardStats = async (): Promise<DashboardStat[]> => {
  const { items, collections } = await loadVault()

  return [
    { id: 'items', label: 'Items', value: items.length },
    { id: 'collections', label: 'Collections', value: collections.length },
    {
      id: 'favorite-items',
      label: 'Favorite Items',
      value: items.filter((item) => item.favorite).length,
    },
    {
      id: 'pinned-items',
      label: 'Pinned Items',
      value: items.filter((item) => item.pinned).length,
    },
  ]
}

export const getRecentCollections = async (
  now: number = Date.now(),
): Promise<DashboardCollection[]> =>
  toDashboardCollections(
    await topCollectionsByRecency(RECENT_COLLECTION_LIMIT),
    now,
  )

// Sorted like the browser's default, or the list jumps when the page loads
export const getAllCollections = async (
  now: number = Date.now(),
): Promise<DashboardCollection[]> => {
  const { collections } = await loadVault()

  return sortCollections(
    await toDashboardCollections(collections, now),
    DEFAULT_COLLECTION_SORT,
  )
}

export const getPinnedItems = async (
  now: number = Date.now(),
): Promise<DashboardItem[]> => {
  const { items } = await loadVault()

  return toDashboardItems(
    items.filter((item) => item.pinned).sort(byUpdatedAtDesc),
    now,
  )
}

export const getRecentItems = async (
  now: number = Date.now(),
): Promise<DashboardItem[]> => {
  const { items } = await loadVault()

  return toDashboardItems(
    [...items].sort(byUpdatedAtDesc).slice(0, RECENT_ITEM_LIMIT),
    now,
  )
}

export type ItemListOptions = {
  sort: ItemSortId
  page: number
  size: PageSize
}

// Cut before the cards are made, as each one looks up its file
const getItemPage = async (
  source: readonly Item[],
  { sort, page, size }: ItemListOptions,
  now: number,
): Promise<Page<DashboardItem>> => {
  const list = paginate(sortItems(source, sort), page, size)

  return { ...list, items: await toDashboardItems(list.items, now) }
}

export const getItemsByType = async (
  type: ItemTypeId,
  options: ItemListOptions,
  now: number = Date.now(),
): Promise<Page<DashboardItem>> => {
  const { items } = await loadVault()

  return getItemPage(
    items.filter((item) => item.type === type),
    options,
    now,
  )
}

export const getItemsByCollection = async (
  collectionId: string,
  options: ItemListOptions,
  now: number = Date.now(),
): Promise<Page<DashboardItem>> => {
  const { itemsByCollection } = await loadVaultIndex()

  return getItemPage(itemsByCollection.get(collectionId) ?? [], options, now)
}

export const getFavoriteItems = async (
  options: ItemListOptions,
  now: number = Date.now(),
): Promise<Page<DashboardItem>> => {
  const { items } = await loadVault()

  return getItemPage(
    items.filter((item) => item.favorite),
    options,
    now,
  )
}

export const getItemById = async (
  id: string,
  now: number = Date.now(),
): Promise<DashboardItem | undefined> => {
  const { items } = await loadVault()
  const [item] = await toDashboardItems(
    items.filter((entry) => entry.id === id),
    now,
  )

  return item
}

// For a link to an item that the page's own list may not have
export const getLinkedItem = async ({
  item,
}: ItemSearchParams): Promise<DashboardItem | undefined> => {
  const id = firstParam(item)

  return id ? getItemById(id) : undefined
}

export const getCollectionById = async (
  id: string,
): Promise<Collection | undefined> => findCollection(id)
