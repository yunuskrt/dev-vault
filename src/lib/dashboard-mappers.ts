// Gets everything as arguments and never reads the vault itself

import { formatDate, formatFileSize, formatRelativeTime } from '@/lib/format'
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

export type ItemAsset = {
  path: string
  size: number
  // Another one for every change of the file
  version: string
}

// Encoded part by part. `?v=`: context/docs/code-notes.md § Serving assets
const assetUrlFor = ({ path, version }: ItemAsset): string =>
  `/api/assets/${path.split('/').map(encodeURIComponent).join('/')}?v=${version}`

// Paths inside the vault, and the hash of the item's file
type ItemFiles = {
  path: string
  // Left out when the file is missing
  asset?: ItemAsset
  revision: string
}

export const toDashboardItem = (
  item: Item,
  now: number,
  collectionsById: ReadonlyMap<string, Collection>,
  { path, asset, revision }: ItemFiles,
): DashboardItem => ({
  ...item,
  collections: resolveCollections(item.collectionIds, collectionsById),
  typeLabel: ITEM_TYPE_META[item.type].label,
  path,
  assetUrl: asset ? assetUrlFor(asset) : null,
  fileSize: asset?.size ?? null,
  sizeLabel: asset ? formatFileSize(asset.size) : null,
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
