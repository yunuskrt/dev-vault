import React from 'react'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
}

const ItemDetails = ({ item }: Props) => {
  const rows = [
    { label: 'Path', value: item.path, isCode: true },
    ...(item.sizeLabel ? [{ label: 'Size', value: item.sizeLabel }] : []),
    { label: 'Created', value: item.createdLabel },
    {
      label: 'Updated',
      value: `${item.updatedDateLabel} (${item.updatedLabel})`,
    },
  ]

  return (
    <dl className="flex shrink-0 flex-col gap-2 rounded-lg border border-border bg-background/50 p-3 text-xs">
      {rows.map(({ label, value, isCode }) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              'min-w-0 text-right wrap-anywhere',
              isCode && 'font-mono',
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export default ItemDetails
