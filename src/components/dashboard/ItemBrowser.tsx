'use client'

import React, { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNewItem } from '@/hooks/useNewItem'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemTypeId } from '@/types/vault'
import {
  DEFAULT_ITEM_SORT,
  ITEM_SORT_OPTIONS,
  sortItems,
  type ItemSortId,
} from '@/lib/item-sort'
import type { ItemView } from '@/types/items'
import ItemDrawer from '@/components/dashboard/ItemDrawer'
import ItemGrid from '@/components/dashboard/ItemGrid'
import ViewToggle from '@/components/dashboard/ViewToggle'
import SortSelect from '@/components/dashboard/SortSelect'

type Props = {
  items: DashboardItem[]
  // The item in the address, which may not be in `items`
  linkedItem?: DashboardItem
  emptyMessage: string
  // Left out on a page with items of several types
  type?: ItemTypeId
}

const ItemBrowser = ({ items, linkedItem, emptyMessage, type }: Props) => {
  const { openNewItem } = useNewItem()
  const [sort, setSort] = useState<ItemSortId>(DEFAULT_ITEM_SORT)
  const [view, setView] = useState<ItemView>(type === 'file' ? 'list' : 'grid')

  const sorted = useMemo(() => sortItems(items, sort), [items, sort])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SortSelect
          value={sort}
          onChange={setSort}
          options={ITEM_SORT_OPTIONS}
          label="Sort items by"
        />

        <div className="flex items-center gap-2">
          <ViewToggle value={view} onChange={setView} />
          {type && (
            <Button
              size="sm"
              onClick={(event) =>
                openNewItem({ opener: event.currentTarget, type })
              }
            >
              <Plus className="size-4" />
              New {ITEM_TYPE_META[type].label}
            </Button>
          )}
        </div>
      </div>

      <ItemGrid
        items={sorted}
        view={view}
        type={type}
        emptyMessage={emptyMessage}
      />
      <ItemDrawer items={items} linkedItem={linkedItem} />
    </div>
  )
}

export default ItemBrowser
