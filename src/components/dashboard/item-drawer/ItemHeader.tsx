import React, { Fragment } from 'react'
import Link from 'next/link'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { DashboardItem } from '@/types/dashboard'
import ItemMarkers from '@/components/dashboard/ItemMarkers'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  item: DashboardItem
}

const ItemHeader = ({ item }: Props) => {
  return (
    <SheetHeader className="shrink-0 border-b border-border pr-14">
      <div className="flex items-start gap-3">
        <TypeIcon type={item.type} chip />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <SheetTitle className="min-w-0 wrap-anywhere">
              {item.title}
            </SheetTitle>
            <ItemMarkers item={item} />
          </div>
          <SheetDescription className="text-xs wrap-anywhere">
            {item.typeLabel}
            {item.collections.map(({ id, name }, index) => (
              <Fragment key={id}>
                {index === 0 ? ' · ' : ', '}
                <Link
                  href={`/collections/${encodeURIComponent(id)}`}
                  className="hover:text-foreground hover:underline"
                >
                  {name}
                </Link>
              </Fragment>
            ))}
          </SheetDescription>
        </div>
      </div>
    </SheetHeader>
  )
}

export default ItemHeader
