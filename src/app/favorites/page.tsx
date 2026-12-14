import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import ItemBrowser from '@/components/dashboard/ItemBrowser'
import { getFavoriteItems } from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'

type Props = {}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const FavoritesPage = async ({}: Props) => {
  const favoriteItems = await getFavoriteItems()

  return (
    <>
      <MainHeader
        title="Favorites"
        subtitle={`${pluralize(favoriteItems.length, 'favorite item')} in your vault`}
      />
      <div className="p-6">
        <ItemBrowser
          items={favoriteItems}
          emptyMessage="No favorite items yet."
        />
      </div>
    </>
  )
}

export default FavoritesPage
