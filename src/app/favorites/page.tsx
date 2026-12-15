import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import ItemBrowser from '@/components/dashboard/ItemBrowser'
import { getFavoriteItems, getLinkedItem } from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'
import { readItemListOptions } from '@/lib/item-list-options'
import type { ItemSearchParams } from '@/types/dashboard'

type Props = {
  searchParams: Promise<ItemSearchParams>
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const FavoritesPage = async ({ searchParams }: Props) => {
  const search = await searchParams
  const options = await readItemListOptions(search)
  const favorites = await getFavoriteItems(options)

  return (
    <>
      <MainHeader
        title="Favorites"
        subtitle={`${pluralize(favorites.total, 'favorite item')} in your vault`}
      />
      <div className="p-6">
        <ItemBrowser
          list={favorites}
          linkedItem={await getLinkedItem(search)}
          sort={options.sort}
          pageSize={options.size}
          emptyMessage="No favorites yet. Open an item and choose Favorite."
        />
      </div>
    </>
  )
}

export default FavoritesPage
