// Gets everything as arguments and never reads the vault itself

import { formatDate, formatRelativeTime } from '@/lib/format'
import { ITEM_TYPE_META, getDominantTypes } from '@/lib/item-types'
import type {
  DashboardCollection,
  DashboardItem,
  ItemCollection,
} from '@/types/dashboard'
import type { Collection, Item } from '@/types/vault'

const resolveCollections = (
  ids: string[],
  collectionsById: ReadonlyMap<string, Collection>,
): ItemCollection[] =>
  ids.flatMap((id) => {
    const collection = collectionsById.get(id)
    return collection ? [{ id, name: collection.name }] : []
  })

// No fallback, so a new item type can't compile without its copy text
const copyTextFor = (item: Item): string => {
  switch (item.type) {
    case 'snippet':
    case 'command':
    case 'prompt':
    case 'note':
      return item.content
    case 'url':
      return item.url
    case 'image':
      return item.fileName
    case 'file':
      return item.content ?? item.fileName
  }
}

// Encoded part by part, as a name may hold a space, a `#` or a `?`
const assetUrlFor = (assetPath: string): string =>
  `/api/assets/${assetPath.split('/').map(encodeURIComponent).join('/')}`

// Paths inside the vault, and the hash of the item's file
type ItemFiles = {
  path: string
  assetPath?: string
  revision: string
}

export const toDashboardItem = (
  item: Item,
  now: number,
  collectionsById: ReadonlyMap<string, Collection>,
  { path, assetPath, revision }: ItemFiles,
): DashboardItem => ({
  ...item,
  collections: resolveCollections(item.collectionIds, collectionsById),
  typeLabel: ITEM_TYPE_META[item.type].label,
  path,
  assetUrl: assetPath ? assetUrlFor(assetPath) : null,
  createdLabel: formatDate(item.createdAt),
  updatedLabel: formatRelativeTime(item.updatedAt, now),
  updatedDateLabel: formatDate(item.updatedAt),
  copyText: copyTextFor(item),
  revision,
})

export const toDashboardCollection = (
  collection: Collection,
  now: number,
  collectionItems: readonly Item[],
): DashboardCollection => ({
  ...collection,
  count: collectionItems.length,
  updatedLabel: formatRelativeTime(collection.updatedAt, now),
  dominantTypes: getDominantTypes(collectionItems),
})
