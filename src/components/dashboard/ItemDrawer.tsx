'use client'

import React, { useRef, useState } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useItemParam } from '@/hooks/useItemParam'
import type { DashboardItem } from '@/types/dashboard'
import ItemContent from '@/components/dashboard/item-drawer/ItemContent'
import ItemDetails from '@/components/dashboard/item-drawer/ItemDetails'
import ItemHeader from '@/components/dashboard/item-drawer/ItemHeader'
import ItemTags from '@/components/dashboard/item-drawer/ItemTags'
import MissingItem from '@/components/dashboard/item-drawer/MissingItem'

type Props = {
  items: DashboardItem[]
  // The item in the address, which may not be in `items`
  linkedItem?: DashboardItem
}

const ItemDrawer = ({ items, linkedItem }: Props) => {
  const { itemId, closeItem } = useItemParam()
  const opener = useRef<Element | null>(null)

  // Kept after closing, so the drawer isn't empty while it slides out
  const [shownId, setShownId] = useState(itemId)
  if (itemId && itemId !== shownId) setShownId(itemId)

  const item = [...items, ...(linkedItem ? [linkedItem] : [])].find(
    (entry) => entry.id === (itemId ?? shownId),
  )

  return (
    <Sheet
      open={itemId !== null}
      onOpenChange={(open) => {
        if (!open) closeItem()
      }}
    >
      <SheetContent
        className="gap-0 outline-none data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement
          // Radix picks the first button, which can be deep in the content
          event.preventDefault()
          if (event.currentTarget instanceof HTMLElement) {
            event.currentTarget.focus()
          }
        }}
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a `SheetTrigger`
          event.preventDefault()
          if (opener.current instanceof HTMLElement) {
            opener.current.focus({ preventScroll: true })
          }
        }}
      >
        {item ? (
          <>
            <ItemHeader item={item} />
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
              {/* Not in the header, where a long one would hide the rest */}
              {item.description && (
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {item.description}
                </p>
              )}
              <ItemContent item={item} />
              <ItemTags tags={item.tags} />
              <ItemDetails item={item} />
            </div>
          </>
        ) : (
          <MissingItem />
        )}
      </SheetContent>
    </Sheet>
  )
}

export default ItemDrawer
