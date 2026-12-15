'use client'

import React, { useMemo, useState } from 'react'
import { CARD_GRID_CLASS } from '@/lib/ui-classes'
import type { DashboardCollection } from '@/types/dashboard'
import {
  COLLECTION_SORT_OPTIONS,
  DEFAULT_COLLECTION_SORT,
  sortCollections,
  type CollectionSortId,
} from '@/lib/collection-sort'
import CollectionCard from '@/components/dashboard/CollectionCard'
import EmptyState from '@/components/dashboard/EmptyState'
import NewCollectionButton from '@/components/dashboard/NewCollectionButton'
import SortSelect from '@/components/dashboard/SortSelect'

type Props = {
  collections: DashboardCollection[]
}

const CollectionBrowser = ({ collections }: Props) => {
  const [sort, setSort] = useState<CollectionSortId>(DEFAULT_COLLECTION_SORT)

  const sorted = useMemo(
    () => sortCollections(collections, sort),
    [collections, sort],
  )

  return (
    <div className="flex flex-col gap-4">
      <SortSelect
        value={sort}
        onChange={setSort}
        options={COLLECTION_SORT_OPTIONS}
        label="Sort collections by"
      />

      {sorted.length === 0 ? (
        <EmptyState message="No collections in your vault yet.">
          <NewCollectionButton variant="outline" />
        </EmptyState>
      ) : (
        <div className={CARD_GRID_CLASS}>
          {sorted.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      )}
    </div>
  )
}

export default CollectionBrowser
