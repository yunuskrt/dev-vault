'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useCardFocus } from '@/hooks/useCardFocus'
import type { DashboardItem } from '@/types/dashboard'
import CardFlags from '@/components/dashboard/CardFlags'
import CardLink from '@/components/dashboard/CardLink'
import Thumbnail from '@/components/dashboard/image-card/Thumbnail'

type Props = {
  item: DashboardItem
}

const ImageCard = ({ item }: Props) => {
  const card = useCardFocus()

  return (
    <Card
      ref={card}
      className="relative gap-0 py-0 transition-shadow hover:ring-ring/40"
    >
      {/* Another address is another image, which starts over */}
      <Thumbnail key={item.assetUrl} url={item.assetUrl} />
      <div className="flex items-center gap-3 px-4 py-3">
        <h3 className="min-w-0 flex-1 font-medium">
          <CardLink item={item} />
        </h3>
        <CardFlags item={item} />
        <span className="shrink-0 text-xs text-muted-foreground">
          {item.updatedLabel}
        </span>
      </div>
    </Card>
  )
}

export default ImageCard
