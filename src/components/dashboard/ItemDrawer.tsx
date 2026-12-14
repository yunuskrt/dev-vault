'use client'

import React, { useRef, useState } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { itemHref, useItemParam } from '@/hooks/useItemParam'
import { useKeepScroll } from '@/hooks/useKeepScroll'
import { focusMain } from '@/lib/focus-main'
import type { DashboardItem } from '@/types/dashboard'
import CommitFooter from '@/components/dashboard/item-drawer/CommitFooter'
import ItemActions from '@/components/dashboard/item-drawer/ItemActions'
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

const cardLinkSelector = (id: string): string =>
  `main a[href="${CSS.escape(itemHref(id))}"]`

const ItemDrawer = ({ items, linkedItem }: Props) => {
  const { itemId, closeItem } = useItemParam()
  const opener = useRef<HTMLElement | null>(null)

  useKeepScroll(itemId !== null)

  // Kept after closing, so the drawer isn't empty while it slides out
  const [shownId, setShownId] = useState(itemId)
  if (itemId && itemId !== shownId) setShownId(itemId)

  // A deleted item stays in the drawer until it has slid out
  const [deletedItem, setDeletedItem] = useState<DashboardItem | null>(null)

  const item = [
    ...items,
    ...(linkedItem ? [linkedItem] : []),
    ...(deletedItem ? [deletedItem] : []),
  ].find((entry) => entry.id === (itemId ?? shownId))

  const rememberOpener = () => {
    // Safari doesn't focus a clicked link, so this can be another element
    opener.current = shownId
      ? (document.activeElement?.closest<HTMLElement>(
          cardLinkSelector(shownId),
        ) ?? null)
      : null
  }

  const returnFocus = () => {
    // The card that opened the drawer can be gone, for example after Pin
    const card = opener.current?.isConnected
      ? opener.current
      : shownId &&
        document.querySelector<HTMLElement>(cardLinkSelector(shownId))

    if (card) card.focus({ preventScroll: true })
    else focusMain()
  }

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
          rememberOpener()
          // Radix picks the first button, which can be deep in the content
          event.preventDefault()
          if (event.currentTarget instanceof HTMLElement) {
            event.currentTarget.focus()
          }
        }}
        onCloseAutoFocus={(event) => {
          // Radix returns the focus only to a `SheetTrigger`
          event.preventDefault()
          returnFocus()
          setDeletedItem(null)
        }}
      >
        {item ? (
          <>
            <ItemHeader item={item} />
            {/* Keyed, so a save in progress never shows on another item */}
            <ItemActions
              key={item.id}
              item={item}
              onDelete={() => setDeletedItem(item)}
              onDeleted={() => closeItem(item.id)}
            />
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
            <CommitFooter />
          </>
        ) : (
          <MissingItem />
        )}
      </SheetContent>
    </Sheet>
  )
}

export default ItemDrawer
