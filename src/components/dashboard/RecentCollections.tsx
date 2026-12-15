import React from 'react'
import { WIDE_GRID_CLASS } from '@/lib/ui-classes'
import type { DashboardCollection } from '@/types/dashboard'
import CollectionCard from '@/components/dashboard/CollectionCard'
import EmptyState from '@/components/dashboard/EmptyState'
import NewCollectionButton from '@/components/dashboard/NewCollectionButton'

type Props = {
  collections: DashboardCollection[]
}

const RecentCollections = ({ collections }: Props) => {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold">Recent Collections</h2>
      {collections.length === 0 ? (
        <EmptyState message="No collections yet. Use them to group items of any type.">
          <NewCollectionButton variant="outline" />
        </EmptyState>
      ) : (
        <div className={WIDE_GRID_CLASS}>
          {collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      )}
    </section>
  )
}

export default RecentCollections
