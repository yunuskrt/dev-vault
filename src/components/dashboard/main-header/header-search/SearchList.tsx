import React from 'react'
import type { SearchResult } from '@/types/search'
import SearchResultRow from '@/components/dashboard/main-header/header-search/SearchResultRow'

type Props = {
  listId: string
  results: SearchResult[]
  activeId?: string
  // Shown in place of the list: searching, no results or an error
  message?: string
  optionId: (resultId: string) => string
  onChoose: (result: SearchResult) => void
  onHover: (resultId: string) => void
}

const SearchList = ({
  listId,
  results,
  activeId,
  message,
  optionId,
  onChoose,
  onHover,
}: Props) => {
  return (
    <div
      className="absolute inset-x-0 top-full z-50 mt-1 max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
      // Chrome lets Tab into a scrolling box, and the list closes under it
      tabIndex={-1}
      // Keeps the focus in the search box, so a click doesn't close the list
      onMouseDown={(event) => event.preventDefault()}
    >
      {message ? (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">{message}</p>
      ) : (
        <ul id={listId} role="listbox" aria-label="Search results">
          {results.map((result) => (
            <SearchResultRow
              key={result.id}
              id={optionId(result.id)}
              result={result}
              isActive={result.id === activeId}
              onChoose={() => onChoose(result)}
              onHover={() => onHover(result.id)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

export default SearchList
