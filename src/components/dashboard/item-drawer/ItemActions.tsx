'use client'

import React from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copyText } from '@/lib/copy-text'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'
import DownloadLink from '@/components/dashboard/DownloadLink'
import FlagButton from '@/components/dashboard/FlagButton'
import DeleteButton from '@/components/dashboard/item-drawer/DeleteButton'
import EditButton from '@/components/dashboard/item-drawer/EditButton'

type Props = {
  item: DashboardItem
  editButtonId: string
  onEdit: () => void
  onDelete: () => void
  onDeleted: () => void
}

const ItemActions = ({
  item,
  editButtonId,
  onEdit,
  onDelete,
  onDeleted,
}: Props) => {
  // Six buttons fit in one row only when some show just their icon
  const hasDownload = item.assetUrl !== null

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-4 py-2.5 sm:gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={!item.copyText.trim()}
        onClick={() => copyText(item.copyText)}
      >
        <Copy />
        <span className={cn(hasDownload && 'sr-only sm:not-sr-only')}>
          Copy
        </span>
      </Button>
      {item.assetUrl && <DownloadLink url={item.assetUrl} title={item.title} />}
      <FlagButton item={item} flag="favorite" />
      <FlagButton item={item} flag="pinned" />
      <EditButton id={editButtonId} onClick={onEdit} />
      <DeleteButton
        item={item}
        isCompact={hasDownload}
        onDelete={onDelete}
        onDeleted={onDeleted}
      />
    </div>
  )
}

export default ItemActions
