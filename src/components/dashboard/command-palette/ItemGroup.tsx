import React from 'react'
import PaletteRow from '@/components/dashboard/command-palette/PaletteRow'
import MarkedText from '@/components/dashboard/MarkedText'
import TypeIcon from '@/components/dashboard/TypeIcon'
import { CommandGroup } from '@/components/ui/command'
import { itemValue } from '@/lib/command-palette/entries'
import type { SearchResult } from '@/types/search'

type Props = {
  results: SearchResult[]
  // In place of the rows: searching, or an error
  message?: string
  onOpen: (id: string) => void
}

const ItemGroup = ({ results, message, onOpen }: Props) => {
  if (!message && results.length === 0) return null

  return (
    <CommandGroup heading="Items">
      {message ? (
        <p className="px-3 py-2 text-sm text-muted-foreground">{message}</p>
      ) : (
        results.map(({ id, type, title, snippet, highlights }) => (
          <PaletteRow
            key={id}
            value={itemValue(id)}
            icon={<TypeIcon type={type} />}
            onRun={() => onOpen(id)}
          >
            <p className="truncate font-medium">
              <MarkedText text={title} ranges={highlights.title} />
            </p>
            {snippet && (
              <p className="truncate text-xs text-muted-foreground">
                <MarkedText text={snippet} ranges={highlights.snippet} />
              </p>
            )}
          </PaletteRow>
        ))
      )}
    </CommandGroup>
  )
}

export default ItemGroup
