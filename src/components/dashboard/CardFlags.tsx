import React from 'react'
import type { DashboardItem } from '@/types/dashboard'
import FlagButton from '@/components/dashboard/FlagButton'

type Props = {
  item: DashboardItem
}

const CardFlags = ({ item }: Props) => {
  return (
    <div className="relative z-10 flex shrink-0 items-center gap-2.5">
      <FlagButton item={item} flag="pinned" isCompact />
      <FlagButton item={item} flag="favorite" isCompact />
    </div>
  )
}

export default CardFlags
