import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import CollectionBrowser from '@/components/dashboard/CollectionBrowser'
import NewCollectionButton from '@/components/dashboard/NewCollectionButton'
import { getAllCollections } from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'

type Props = {}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const CollectionsPage = async ({}: Props) => {
  const allCollections = await getAllCollections()

  return (
    <>
      <MainHeader
        title="Collections"
        subtitle={`${pluralize(allCollections.length, 'collection')} in your vault`}
        actions={<NewCollectionButton />}
      />
      <div className="p-6">
        <CollectionBrowser collections={allCollections} />
      </div>
    </>
  )
}

export default CollectionsPage
