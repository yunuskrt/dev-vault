'use client'

import React from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copyText } from '@/lib/copy-text'
import type { DashboardItem } from '@/types/dashboard'
import FlagButton from '@/components/dashboard/FlagButton'

type Props = {
  item: DashboardItem
}

const ItemActions = ({ item }: Props) => {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2.5">
      <Button
        variant="outline"
        size="sm"
        disabled={!item.copyText.trim()}
        onClick={() => copyText(item.copyText)}
      >
        <Copy />
        Copy
      </Button>
      <FlagButton item={item} flag="favorite" />
      <FlagButton item={item} flag="pinned" />
    </div>
  )
}

export default ItemActions
