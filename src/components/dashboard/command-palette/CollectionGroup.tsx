import React from 'react'
import { Folder } from 'lucide-react'
import PaletteRow from '@/components/dashboard/command-palette/PaletteRow'
import { CommandGroup } from '@/components/ui/command'
import type { PaletteCollection } from '@/lib/command-palette/entries'

type Props = {
  collections: PaletteCollection[]
  onOpen: (href: string) => void
}

const CollectionGroup = ({ collections, onOpen }: Props) => {
  if (collections.length === 0) return null

  return (
    <CommandGroup heading="Collections">
      {collections.map(({ value, label, href }) => (
        <PaletteRow
          key={value}
          value={value}
          icon={<Folder aria-hidden="true" className="size-4 shrink-0" />}
          onRun={() => onOpen(href)}
        >
          <p className="truncate">{label}</p>
        </PaletteRow>
      ))}
    </CommandGroup>
  )
}

export default CollectionGroup
