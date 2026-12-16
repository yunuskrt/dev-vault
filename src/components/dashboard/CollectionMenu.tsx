'use client'

import React, { useRef } from 'react'
import { EllipsisVertical, Pencil, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCollectionDialogs } from '@/hooks/useCollectionDialogs'
import { TOUCH_ICON } from '@/lib/touch'
import { cn } from '@/lib/utils'
import type { CollectionTarget } from '@/types/collection-form'

type Props = {
  collection: CollectionTarget
  className?: string
}

// On a card and on the collection's own page
const CollectionMenu = ({ collection, className }: Props) => {
  const trigger = useRef<HTMLButtonElement>(null)
  const { openEditCollection, openDeleteCollection } = useCollectionDialogs()

  const open = (show: typeof openEditCollection) => {
    if (trigger.current) show({ opener: trigger.current, collection })
  }

  return (
    // Not modal, so the dialog it opens can take the focus
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        ref={trigger}
        aria-label={`Actions for ${collection.name}`}
        className={cn(
          'shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none data-[state=open]:bg-muted data-[state=open]:text-foreground',
          TOUCH_ICON,
          className,
        )}
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem
          className="gap-2 px-2 py-1.5"
          onSelect={() => open(openEditCollection)}
        >
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="gap-2 px-2 py-1.5"
          onSelect={() => open(openDeleteCollection)}
        >
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default CollectionMenu
