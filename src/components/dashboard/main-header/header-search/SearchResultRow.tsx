import React from 'react'
import { cn } from '@/lib/utils'
import type { SearchResult } from '@/types/search'
import TypeIcon from '@/components/dashboard/TypeIcon'
import MarkedText from '@/components/dashboard/main-header/header-search/MarkedText'

type Props = {
  id: string
  result: SearchResult
  isActive: boolean
  onChoose: () => void
  onHover: () => void
}

const SearchResultRow = ({
  id,
  result,
  isActive,
  onChoose,
  onHover,
}: Props) => {
  return (
    <li
      id={id}
      role="option"
      aria-selected={isActive}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2',
        isActive && 'bg-accent text-accent-foreground',
      )}
      onClick={onChoose}
      onMouseMove={onHover}
    >
      <TypeIcon type={result.type} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <MarkedText text={result.title} ranges={result.highlights.title} />
        </p>
        {result.snippet && (
          <p className="truncate text-xs text-muted-foreground">
            <MarkedText
              text={result.snippet}
              ranges={result.highlights.snippet}
            />
          </p>
        )}
      </div>
    </li>
  )
}

export default SearchResultRow
