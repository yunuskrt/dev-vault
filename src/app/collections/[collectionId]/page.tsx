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

  const collectionItems = await getItemsByCollection(collection.id)

  return (
    <>
      <MainHeader
        title={collection.name}
        subtitle={`${pluralize(collectionItems.length, 'item')} in this collection`}
        description={collection.description}
        actions={
          <CollectionMenu
            collection={{ ...collection, count: collectionItems.length }}
            className="mt-0.5"
          />
        }
      />
      <div className="p-6">
        <ItemBrowser
          items={collectionItems}
          linkedItem={await getLinkedItem(await searchParams)}
          emptyMessage="No items in this collection yet."
        />
      </div>
    </>
  )
}

export default CollectionPage
