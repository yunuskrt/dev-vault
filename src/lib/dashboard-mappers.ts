// Gets everything as arguments and never reads the vault itself

import { formatRelativeTime } from '@/lib/format'
import { ITEM_TYPE_META, getDominantTypes } from '@/lib/item-types'
import type { DashboardCollection, DashboardItem } from '@/types/dashboard'
import type { Collection, Item } from '@/types/vault'

const resolveCollectionNames = (
  ids: string[],
  collectionsById: ReadonlyMap<string, Collection>,
) =>
  ids
    .map((id) => collectionsById.get(id)?.name)
    .filter((name) => name !== undefined)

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

export const toDashboardItem = (
  item: Item,
  now: number,
  collectionsById: ReadonlyMap<string, Collection>,
): DashboardItem => ({
  ...item,
  collectionNames: resolveCollectionNames(item.collectionIds, collectionsById),
  typeLabel: ITEM_TYPE_META[item.type].label,
  updatedLabel: formatRelativeTime(item.updatedAt, now),
  copyText: copyTextFor(item),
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
