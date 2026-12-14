'use client'

import React from 'react'
import { Card } from '@/components/ui/card'
import { useCardFocus } from '@/hooks/useCardFocus'
import { FILE_ICONS, fileKind } from '@/lib/file-icons'
import type { DashboardItem } from '@/types/dashboard'
import CardAccent from '@/components/dashboard/CardAccent'
import CardFlags from '@/components/dashboard/CardFlags'
import CardLink from '@/components/dashboard/CardLink'
import DownloadLink from '@/components/dashboard/DownloadLink'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  item: Extract<DashboardItem, { type: 'file' }>
}

const FileRow = ({ item }: Props) => {
  const card = useCardFocus()
  const size = item.sizeLabel ?? 'Missing'

  return (
    <Card
      ref={card}
      className="relative flex-row items-center gap-3 py-3 pr-4 pl-5 transition-shadow hover:ring-ring/40"
    >
      <CardAccent type="file" />
      <TypeIcon type="file" chip icon={FILE_ICONS[fileKind(item.fileName)]} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h3 className="min-w-0 font-medium">
            <CardLink item={item} />
          </h3>
          <CardFlags item={item} />
        </div>
        <p className="text-xs leading-5 text-muted-foreground sm:hidden">
          {size} · {item.updatedLabel}
        </p>
      </div>
      {/* Fixed widths, so the columns line up from row to row */}
      <span className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground sm:inline">
        {size}
      </span>
      <span className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground sm:inline">
        {item.updatedLabel}
      </span>
      <div className="relative z-10 flex shrink-0 justify-end sm:w-28">
        {item.assetUrl && (
          <DownloadLink url={item.assetUrl} title={item.title} />
        )}
      </div>
    </Card>
  )
}

export default FileRow
