import React from 'react'
import { Card } from '@/components/ui/card'
import { collectionHref } from '@/lib/collection-href'
import { pluralize } from '@/lib/format'
import { colorForType } from '@/lib/item-types'
import type { DashboardCollection } from '@/types/dashboard'
import AppLink from '@/components/dashboard/AppLink'
import CollectionMenu from '@/components/dashboard/CollectionMenu'
import ColorDot from '@/components/dashboard/ColorDot'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  collection: DashboardCollection
}

const CollectionCard = ({ collection }: Props) => {
  // The same colour as the first icon in the footer
  const dotColor = colorForType(collection.dominantTypes[0])

  return (
    <Card className="relative h-full gap-0 p-4 transition-shadow hover:ring-ring/40">
      <div className="flex items-center gap-2">
        <ColorDot color={dotColor} size="md" />
        {/* The link covers the card through ::after. The menu sits above it */}
        <h3 className="min-w-0 flex-1 text-sm font-medium">
          <AppLink
            href={collectionHref(collection.id)}
            className="flex items-center after:absolute after:inset-0 after:rounded-[inherit] hover:underline"
          >
            <span className="truncate">{collection.name}</span>
          </AppLink>
        </h3>
        <div className="relative z-10">
          <CollectionMenu collection={collection} className="-my-1 -mr-1" />
        </div>
      </div>

      <p className="mt-1.5 text-xs text-muted-foreground">
        {pluralize(collection.count, 'item')}
      </p>

      {/* A fixed height, so cards match with or without a description */}
      <p className="mt-2 line-clamp-2 h-10 text-xs leading-5 text-muted-foreground">
        {collection.description}
      </p>

      <div className="mt-auto flex items-center gap-2 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {collection.dominantTypes.map((type) => (
            <TypeIcon key={type} type={type} />
          ))}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {collection.updatedLabel}
        </span>
      </div>
    </Card>
  )
}

export default CollectionCard
