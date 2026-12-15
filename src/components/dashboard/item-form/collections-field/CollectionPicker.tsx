'use client'

import React, { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { searchCollections } from '@/lib/collection-search'
import type { CollectionOption } from '@/types/dashboard'

type Props = {
  id: string
  options: CollectionOption[]
  chosen: string[]
  isDisabled: boolean
  onToggle: (id: string) => void
}

const CollectionPicker = ({
  id,
  options,
  chosen,
  isDisabled,
  onToggle,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const matches = searchCollections(options, query)

  const changeOpen = (open: boolean) => {
    setIsOpen(open)
    if (!open) setQuery('')
  }

  // Closed, not hidden: a failed save must not bring it back
  if (isDisabled && isOpen) changeOpen(false)

  const renderList = () => {
    if (options.length === 0) {
      return (
        <p className="px-1 py-2 text-muted-foreground">No collections yet.</p>
      )
    }
    if (matches.length === 0) {
      return (
        <p className="px-1 py-2 text-muted-foreground">
          No collection matches.
        </p>
      )
    }

    return (
      <ul className="flex max-h-60 flex-col overflow-y-auto">
        {matches.map((option) => (
          <li key={option.id}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 wrap-anywhere hover:bg-accent pointer-coarse:min-h-11">
              <input
                type="checkbox"
                checked={chosen.includes(option.id)}
                onChange={() => onToggle(option.id)}
                className="size-4 shrink-0 accent-primary"
              />
              {option.name}
            </label>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <Popover open={isOpen} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          // Read as "Collections Choose", so the name holds what is seen
          aria-labelledby={`${id}-label ${id}`}
        >
          Choose
          <ChevronDown data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Choose collections"
        className="w-[min(18rem,calc(100vw-2rem))]"
      >
        {options.length > 0 && (
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search collections"
            aria-label="Search collections"
            autoComplete="off"
            className="h-9"
          />
        )}
        {renderList()}
      </PopoverContent>
    </Popover>
  )
}

export default CollectionPicker
