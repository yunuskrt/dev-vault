import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import ItemBrowser from '@/components/dashboard/ItemBrowser'
import { getFavoriteItems, getLinkedItem } from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'
import { parseItemSort } from '@/lib/item-list-params'
import type { ItemSearchParams } from '@/types/dashboard'

type Props = {
  searchParams: Promise<ItemSearchParams>
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const FavoritesPage = async ({ searchParams }: Props) => {
  const search = await searchParams
  const sort = parseItemSort(search.sort)
  const favoriteItems = await getFavoriteItems(sort)

  return (
    <>
      <MainHeader
        title="Favorites"
        subtitle={`${pluralize(favoriteItems.length, 'favorite item')} in your vault`}
      />
      <div className="p-6">
        <ItemBrowser
          items={favoriteItems}
          linkedItem={await getLinkedItem(search)}
          sort={sort}
          emptyMessage="No favorite items yet."
        />
      </div>
    </>
  )
}

export default FavoritesPage
