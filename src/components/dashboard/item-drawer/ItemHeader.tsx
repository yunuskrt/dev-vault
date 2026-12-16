import React, { Fragment } from 'react'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { collectionHref } from '@/lib/collection-href'
import type { DashboardItem } from '@/types/dashboard'
import AppLink from '@/components/dashboard/AppLink'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  item: DashboardItem
  // Only while editing, so a collection link can ask first
  onLeave?: (leave: () => void) => void
}

const ItemHeader = ({ item, onLeave }: Props) => {
  return (
    <SheetHeader className="shrink-0 border-b border-border pr-14">
      <div className="flex items-start gap-3">
        <TypeIcon type={item.type} chip />
        <div className="min-w-0 flex-1">
          <SheetTitle className="wrap-anywhere">{item.title}</SheetTitle>
          <SheetDescription className="text-xs wrap-anywhere">
            {item.typeLabel}
            {item.collections.map(({ id, name }, index) => (
              <Fragment key={id}>
                {index === 0 ? ' · ' : ', '}
                <AppLink
                  href={collectionHref(id)}
                  onLeave={onLeave}
                  className="hover:text-foreground hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                >
                  {name}
                </AppLink>
              </Fragment>
            ))}
          </SheetDescription>
        </div>
      </div>
    </SheetHeader>
  )
}

export default ItemHeader
