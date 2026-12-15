import React from 'react'
import { notFound } from 'next/navigation'
import MainHeader from '@/components/dashboard/MainHeader'
import CollectionMenu from '@/components/dashboard/CollectionMenu'
import ItemBrowser from '@/components/dashboard/ItemBrowser'
import { collectionIdFromParam } from '@/lib/collection-href'
import {
  getCollectionById,
  getItemsByCollection,
  getLinkedItem,
} from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'
import { readItemListOptions } from '@/lib/item-list-options'
import type { ItemSearchParams } from '@/types/dashboard'

type Props = {
  params: Promise<{ collectionId: string }>
  searchParams: Promise<ItemSearchParams>
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const CollectionPage = async ({ params, searchParams }: Props) => {
  const { collectionId } = await params
  const collection = await getCollectionById(
    collectionIdFromParam(collectionId),
  )

  if (!collection) {
    notFound()
  }

  const search = await searchParams
  const options = await readItemListOptions(search)
  const list = await getItemsByCollection(collection.id, options)

  return (
    <>
      <MainHeader
        title={collection.name}
        subtitle={`${pluralize(list.total, 'item')} in this collection`}
        description={collection.description}
        actions={
          <CollectionMenu
            collection={{ ...collection, count: list.total }}
            className="mt-0.5"
          />
        }
      />
      <div className="p-6">
        <ItemBrowser
          list={list}
          linkedItem={await getLinkedItem(search)}
          sort={options.sort}
          pageSize={options.size}
          emptyMessage="No items in this collection yet. Add one from an item's form."
        />
      </div>
    </>
  )
}

export default CollectionPage
