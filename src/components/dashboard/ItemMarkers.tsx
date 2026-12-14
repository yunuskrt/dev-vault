import React from 'react'
import { Pin, Star } from 'lucide-react'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
}

const ItemMarkers = ({ item }: Props) => {
  return (
    <>
      {/* Without role="img" a screen reader may skip the label of an svg */}
      {item.pinned && (
        <Pin
          role="img"
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-label="Pinned"
        />
      )}
      {item.favorite && (
        <Star
          role="img"
          className="size-3.5 shrink-0 fill-amber-400 text-amber-400"
          aria-label="Favorite"
        />
      )}
    </>
  )
}

export default ItemMarkers
