'use client'

import React, { startTransition, useOptimistic, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNewItem } from '@/hooks/useNewItem'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemTypeId } from '@/types/vault'
import { withItemSort } from '@/lib/item-list-params'
import { ITEM_SORT_OPTIONS, type ItemSortId } from '@/lib/item-sort'
import type { ItemView } from '@/types/items'
import ItemDrawer from '@/components/dashboard/ItemDrawer'
import ItemGrid from '@/components/dashboard/ItemGrid'
import ViewToggle from '@/components/dashboard/ViewToggle'
import SortSelect from '@/components/dashboard/SortSelect'

type Props = {
  // Already in the order of `sort`
  items: DashboardItem[]
  sort: ItemSortId
  // The item in the address, which may not be in `items`
  linkedItem?: DashboardItem
  emptyMessage: string
  // Left out on a page with items of several types
  type?: ItemTypeId
}

const ItemBrowser = ({
  items,
  sort,
  linkedItem,
  emptyMessage,
  type,
}: Props) => {
  const { openNewItem } = useNewItem()
  const router = useRouter()
  // The new choice shows at once, the list when the server answers
  const [shownSort, setShownSort] = useOptimistic(sort)
  const [view, setView] = useState<ItemView>(type === 'file' ? 'list' : 'grid')

  const changeSort = (next: ItemSortId) => {
    const { pathname, search } = window.location

    startTransition(() => {
      setShownSort(next)
      router.replace(`${pathname}${withItemSort(search, next)}`, {
        scroll: false,
      })
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SortSelect
          value={shownSort}
          onChange={changeSort}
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
        items={items}
        view={view}
        type={type}
        emptyMessage={emptyMessage}
      />
      <ItemDrawer items={items} linkedItem={linkedItem} />
    </div>
  )
}

export default ItemBrowser
