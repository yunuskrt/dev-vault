'use client'

import React from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { DashboardItem } from '@/types/dashboard'
import type { ItemView } from '@/types/items'
import { itemHref, openItem } from '@/hooks/useItemParam'
import CopyButton from '@/components/dashboard/CopyButton'
import ItemMarkers from '@/components/dashboard/ItemMarkers'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  item: DashboardItem
  view: ItemView
}

const ItemCard = ({ item, view }: Props) => {
  const { color } = ITEM_TYPE_META[item.type]
  const isList = view === 'list'

  const accent = (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 left-0 w-1"
      style={{
        backgroundImage: `linear-gradient(to bottom, ${color}, ${color}33)`,
      }}
    />
  )

  const typeIcon = <TypeIcon type={item.type} chip />

  const title = (
    <Link
      href={itemHref(item.id)}
      prefetch={false}
      onNavigate={(event) => {
        // The page already has the item, so the server isn't needed
        event.preventDefault()
        openItem(item.id)
      }}
      className="block truncate after:absolute after:inset-0 after:rounded-[inherit] hover:underline"
    >
      {item.title}
    </Link>
  )

  // Cut off, so cards match. The mask puts the tags above the title link
  const tags = (
    <div className="pointer-events-none flex min-w-0 items-center gap-2 overflow-hidden [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]">
      {item.tags.map((tag) => (
        <Badge key={tag} variant="secondary" className="shrink-0 font-normal">
          #{tag}
        </Badge>
      ))}
    </div>
  )

  // The link covers the card through ::after. The button sits above it
  const copyButton = (
    <div className="relative z-10 flex shrink-0">
      <CopyButton text={item.copyText} label={item.title} />
    </div>
  )

  if (isList) {
    // Fixed widths, so the columns line up from row to row
    return (
      <Card className="relative flex-row items-center gap-3 py-3 pr-4 pl-5 transition-shadow hover:ring-ring/40">
        {accent}
        {typeIcon}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="min-w-0 shrink font-medium sm:w-56 sm:shrink-0">
              {title}
            </h3>
            <ItemMarkers item={item} />
          </div>
          <p className="h-5 truncate text-xs leading-5 text-muted-foreground">
            {item.description}
          </p>
        </div>
        <div className="hidden w-44 shrink-0 lg:block">{tags}</div>
        <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">
          {item.updatedLabel}
        </span>
        {copyButton}
      </Card>
    )
  }

  return (
    <Card className="relative h-full gap-3 py-4 pr-4 pl-5 transition-shadow hover:ring-ring/40">
      {accent}

      <div className="flex items-start gap-3">
        {typeIcon}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <h3 className="min-w-0 font-medium">{title}</h3>
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            <ItemMarkers item={item} />
          </span>
        </div>
      </div>

      {/* A fixed height, so cards match with or without a description */}
      <p className="line-clamp-2 h-10 text-xs leading-5 text-muted-foreground">
        {item.description}
      </p>

      <div className="mt-auto flex items-center gap-2">
        <div className="min-w-0 flex-1">{tags}</div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {item.updatedLabel}
        </span>
        {copyButton}
      </div>
    </Card>
  )
}

export default ItemCard
