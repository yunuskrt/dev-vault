import React from 'react'
import { notFound } from 'next/navigation'
import MainHeader from '@/components/dashboard/MainHeader'
import ItemBrowser from '@/components/dashboard/ItemBrowser'
import { getTypeNavEntry } from '@/lib/dashboard-nav'
import { getItemsByType, getLinkedItem } from '@/lib/dashboard-data'
import { pluralize } from '@/lib/format'
import { readItemListOptions } from '@/lib/item-list-options'
import type { ItemSearchParams } from '@/types/dashboard'

type Props = {
  params: Promise<{ type: string }>
  searchParams: Promise<ItemSearchParams>
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const ItemTypePage = async ({ params, searchParams }: Props) => {
  const { type } = await params
  const entry = await getTypeNavEntry(type)

  if (!entry) {
    notFound()
  }

  const search = await searchParams
  const options = await readItemListOptions(search)

  return (
    <>
      <MainHeader
        hasItemDrawer
        title={entry.label}
        subtitle={`${pluralize(entry.count, 'item')} in your vault`}
      />
      <div className="p-6">
        <ItemBrowser
          list={await getItemsByType(entry.id, options)}
          linkedItem={await getLinkedItem(search)}
          sort={options.sort}
          pageSize={options.size}
          emptyMessage={`No ${entry.label} items in your vault yet.`}
          type={entry.id}
        />
      </div>
    </>
  )
}

export default ItemTypePage
