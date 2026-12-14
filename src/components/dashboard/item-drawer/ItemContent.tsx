import React from 'react'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
}

const textOf = (item: DashboardItem): string => {
  switch (item.type) {
    case 'url':
      return item.url
    case 'image':
      return item.fileName
    case 'file':
      return item.content ?? item.fileName
    default:
      return item.content
  }
}

const ItemContent = ({ item }: Props) => {
  const text = textOf(item)
  const isProse = item.type === 'prompt' || item.type === 'note'

  if (!text.trim()) {
    return <p className="text-sm text-muted-foreground">This item is empty.</p>
  }

  return (
    <pre
      className={cn(
        'shrink-0 overflow-x-auto rounded-lg border border-border bg-background/50 p-3',
        isProse
          ? 'font-sans text-base wrap-anywhere whitespace-pre-wrap'
          : 'font-mono text-sm',
      )}
    >
      {text}
    </pre>
  )
}

export default ItemContent
