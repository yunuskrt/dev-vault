'use client'

import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useItemSort } from '@/hooks/useItemSort'
import { useNewItem } from '@/hooks/useNewItem'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemTypeId } from '@/types/vault'
import type { Page, PageSize } from '@/lib/item-list-params'
import { ITEM_SORT_OPTIONS, type ItemSortId } from '@/lib/item-sort'
import type { ItemView } from '@/types/items'
import ItemDrawer from '@/components/dashboard/ItemDrawer'
import ItemGrid from '@/components/dashboard/ItemGrid'
import ItemPagination from '@/components/dashboard/ItemPagination'
import ViewToggle from '@/components/dashboard/ViewToggle'
import SlowSpinner from '@/components/dashboard/SlowSpinner'
import SortSelect from '@/components/dashboard/SortSelect'

type Props = {
  // One page, already in the order of `sort`
  list: Page<DashboardItem>
  sort: ItemSortId
  pageSize: PageSize
  // The item in the address, which may not be on this page
  linkedItem?: DashboardItem
  emptyMessage: string
  // Left out on a page with items of several types
  type?: ItemTypeId
}

const ItemBrowser = ({
  list,
  sort,
  pageSize,
  linkedItem,
  emptyMessage,
  type,
}: Props) => {
  const { openNewItem } = useNewItem()
  const { shownSort, shownList, isSorting, changeSort } = useItemSort(
    list,
    sort,
  )
  const [view, setView] = useState<ItemView>(type === 'file' ? 'list' : 'grid')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SortSelect
            value={shownSort}
            onChange={changeSort}
            options={ITEM_SORT_OPTIONS}
            label="Sort items by"
          />
          <SlowSpinner
            isPending={isSorting}
            className="text-muted-foreground"
          />
        </div>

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
        items={shownList.items}
        view={view}
        type={type}
        emptyMessage={emptyMessage}
      />
      <ItemPagination list={shownList} pageSize={pageSize} />
      <ItemDrawer items={shownList.items} linkedItem={linkedItem} />
    </div>
  )
}

export default ItemBrowser
