'use client'

import React, { useState } from 'react'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemView } from '@/types/items'
import ItemDrawer from '@/components/dashboard/ItemDrawer'
import ItemGrid from '@/components/dashboard/ItemGrid'
import ViewToggle from '@/components/dashboard/ViewToggle'

type Props = {
  pinnedItems: DashboardItem[]
  recentItems: DashboardItem[]
  // The item in the address, which may be in neither list
  linkedItem?: DashboardItem
}

const DashboardItemSections = ({
  pinnedItems,
  recentItems,
  linkedItem,
}: Props) => {
  const [view, setView] = useState<ItemView>('grid')

  return (
    <>
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Pinned Items</h2>
          <ViewToggle value={view} onChange={setView} />
        </div>
        <ItemGrid items={pinnedItems} view={view} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Recent Items</h2>
        <ItemGrid items={recentItems} view={view} />
      </section>

      <ItemDrawer
        items={[...pinnedItems, ...recentItems]}
        linkedItem={linkedItem}
      />
    </>
  )
}

export default DashboardItemSections
