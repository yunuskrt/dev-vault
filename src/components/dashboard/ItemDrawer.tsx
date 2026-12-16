'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { useBackGuard } from '@/hooks/useBackGuard'
import { useFocusLater } from '@/hooks/useFocusLater'
import { useItemEdit } from '@/hooks/useItemEdit'
import { cardLinkSelector, useItemParam } from '@/hooks/useItemParam'
import { useKeepScroll } from '@/hooks/useKeepScroll'
import { useLeaveWarning } from '@/hooks/useLeaveWarning'
import { aiTextKey } from '@/lib/ai-item'
import { focusMain } from '@/lib/focus-main'
import type { DashboardItem } from '@/types/dashboard'
import DiscardDialog from '@/components/dashboard/DiscardDialog'
import AiSuggestions from '@/components/dashboard/item-drawer/AiSuggestions'
import CommitFooter from '@/components/dashboard/item-drawer/CommitFooter'
import ItemActions from '@/components/dashboard/item-drawer/ItemActions'
import ItemContent from '@/components/dashboard/item-drawer/ItemContent'
import ItemDetails from '@/components/dashboard/item-drawer/ItemDetails'
import ItemEditor from '@/components/dashboard/item-drawer/ItemEditor'
import ItemHeader from '@/components/dashboard/item-drawer/ItemHeader'
import ItemTags from '@/components/dashboard/item-drawer/ItemTags'
import MissingItem from '@/components/dashboard/item-drawer/MissingItem'

type Props = {
  items: DashboardItem[]
  // The item in the address, which may not be in `items`
  linkedItem?: DashboardItem
}

// What the user was doing when the form asked about unsaved changes
type LeaveAction = 'cancel' | 'close' | 'back' | 'link'

const ItemDrawer = ({ items, linkedItem }: Props) => {
  const { itemId, closeItem } = useItemParam()
  // The same as in `CardLink`, so the selector matches its address
  const searchParams = useSearchParams()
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

  const formId = useId()
  const editButtonId = `${formId}-edit`
  const shouldFocusEdit = useRef(false)
  const focusLater = useFocusLater(useRef<string | null>(null))
  const [leaveAction, setLeaveAction] = useState<LeaveAction | null>(null)
  // The page a collection link goes to once the user said yes
  const pendingLeave = useRef<(() => void) | null>(null)
  const edit = useItemEdit({
    idPrefix: formId,
    onDone: () => {
      shouldFocusEdit.current = true
    },
  })
  const { session, isDirty, isSaving } = edit

  // Forward to another item: the form belonged to the one before
  if (session && itemId !== null && itemId !== session.item.id) edit.stop()

  useLeaveWarning(isDirty)
  const backGuard = useBackGuard(isDirty || isSaving, () => {
    if (!isSaving) setLeaveAction('back')
  })

  useEffect(() => {
    if (session || !shouldFocusEdit.current) return

    shouldFocusEdit.current = false
    document.getElementById(editButtonId)?.focus()
  }, [session, editButtonId])

  const leaveEdit = () => {
    edit.stop()
    shouldFocusEdit.current = true
  }

  const cancelEdit = () => {
    if (isSaving) return
    if (isDirty) setLeaveAction('cancel')
    else leaveEdit()
  }

  const requestClose = () => {
    if (isSaving) return
    if (isDirty) setLeaveAction('close')
    else closeItem()
  }

  const requestLeave = (leave: () => void) => {
    if (isSaving) return
    if (!isDirty) return leave()

    pendingLeave.current = leave
    setLeaveAction('link')
  }

  // The form stays until the drawer has slid out, then the close resets it
  const discard = () => {
    if (leaveAction === 'cancel') return leaveEdit()

    backGuard.release()
    if (leaveAction === 'back') window.history.back()
    else if (leaveAction === 'link') leaveForLink()
    else closeItem()
  }

  // Gone first, so a stopped server leaves the item, not the old text
  const leaveForLink = () => {
    leaveEdit()
    pendingLeave.current?.()
    pendingLeave.current = null
  }

  const rememberOpener = () => {
    const active = document.activeElement
    // Safari doesn't focus a clicked link, so this can be another element
    const card = shownId
      ? active?.closest<HTMLElement>(cardLinkSelector(shownId, searchParams))
      : null
    // Such as the search box, which opens items without a card
    const other =
      active instanceof HTMLElement && active.hasAttribute('data-item-opener')
        ? active
        : null

    opener.current = card ?? other
  }

  const returnFocus = () => {
    // The card that opened the drawer can be gone, for example after Pin
    const card = opener.current?.isConnected
      ? opener.current
      : shownId &&
        document.querySelector<HTMLElement>(
          cardLinkSelector(shownId, searchParams),
        )

    if (card) card.focus({ preventScroll: true })
    else focusMain()
  }

  return (
    <Sheet
      open={itemId !== null}
      onOpenChange={(open) => {
        if (!open) requestClose()
      }}
    >
      <SheetContent
        showCloseButton={!isSaving}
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
          edit.stop()
        }}
      >
        {/* The form never gives way to a refresh or a deleted item */}
        {session ? (
          <>
            <ItemHeader item={session.item} onLeave={requestLeave} />
            <ItemEditor
              key={session.item.id}
              idPrefix={formId}
              edit={edit}
              onCancel={cancelEdit}
            />
          </>
        ) : item ? (
          <>
            <ItemHeader item={item} />
            {/* Keyed, so a save in progress never shows on another item */}
            <ItemActions
              key={item.id}
              item={item}
              editButtonId={editButtonId}
              onEdit={() => edit.start(item)}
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
              {/* New text drops the suggestions; a save or Pin keeps them */}
              <AiSuggestions
                key={aiTextKey(item)}
                item={item}
                idPrefix={`${formId}-ai`}
                onContentSaved={focusLater}
              />
              <ItemDetails item={item} />
            </div>
            <CommitFooter />
          </>
        ) : (
          <MissingItem />
        )}
        <DiscardDialog
          title="Discard your changes?"
          open={leaveAction !== null}
          onOpenChange={(open) => {
            if (!open) setLeaveAction(null)
          }}
          onDiscard={discard}
        />
      </SheetContent>
    </Sheet>
  )
}

export default ItemDrawer
