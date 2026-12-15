'use client'

import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNewItem } from '@/hooks/useNewItem'
import { TOUCH_SIZE } from '@/lib/touch'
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
  const { openNewItem } = useNewItem()
  const [view, setView] = useState<ItemView>('grid')

  return (
    <>
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Pinned Items</h2>
          <ViewToggle value={view} onChange={setView} />
        </div>
        <ItemGrid
          items={pinnedItems}
          view={view}
          emptyMessage="Nothing pinned yet. Open an item and choose Pin."
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Recent Items</h2>
        <ItemGrid
          items={recentItems}
          view={view}
          emptyMessage="No items yet. Create your first item."
          emptyAction={
            <Button
              size="sm"
              variant="outline"
              className={TOUCH_SIZE}
              onClick={(event) => openNewItem({ opener: event.currentTarget })}
            >
              <Plus className="size-4" />
              New Item
            </Button>
          }
        />
      </section>

      <ItemDrawer
        items={[...pinnedItems, ...recentItems]}
        linkedItem={linkedItem}
      />
    </>
  )
}

export default DashboardItemSections
