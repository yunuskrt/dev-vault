import React from 'react'
import { CARD_GRID_CLASS } from '@/lib/ui-classes'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemView } from '@/types/items'
import type { ItemTypeId } from '@/types/vault'
import FileRow from '@/components/dashboard/FileRow'
import ImageCard from '@/components/dashboard/ImageCard'
import ItemCard from '@/components/dashboard/ItemCard'
import EmptyState from '@/components/dashboard/EmptyState'

type Props = {
  items: DashboardItem[]
  view: ItemView
  // Set when every item has this type, which can have its own cards
  type?: ItemTypeId
  emptyMessage: string
  // Such as a button that fills the empty place
  emptyAction?: React.ReactNode
}

const ItemGrid = ({ items, view, type, emptyMessage, emptyAction }: Props) => {
  if (items.length === 0) {
    return <EmptyState message={emptyMessage}>{emptyAction}</EmptyState>
  }

  const renderItem = (item: DashboardItem) => {
    if (type === 'image' && view === 'grid')
      return <ImageCard key={item.id} item={item} />
    if (type === 'file' && view === 'list' && item.type === 'file')
      return <FileRow key={item.id} item={item} />

    return <ItemCard key={item.id} item={item} view={view} />
  }

  return (
    <div className={view === 'grid' ? CARD_GRID_CLASS : 'flex flex-col gap-2'}>
      {items.map(renderItem)}
    </div>
  )
}

export default ItemGrid
