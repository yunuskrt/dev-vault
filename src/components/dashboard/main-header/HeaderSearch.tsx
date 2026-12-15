'use client'

import React, { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { itemHref, pushItem } from '@/hooks/useItemParam'
import { useItemSearch, type ItemSearchState } from '@/hooks/useItemSearch'
import { pluralize } from '@/lib/format'
import type { SearchResult } from '@/types/search'
import SearchList from '@/components/dashboard/main-header/header-search/SearchList'

type Props = {
  // Without one, a result opens on the dashboard
  hasItemDrawer: boolean
}

const messageFor = (state: ItemSearchState): string | undefined => {
  if (state.status === 'slow') return 'Searching…'
  if (state.status === 'error') return state.message
  if (state.status === 'done' && state.results.length === 0) {
    return `No items match "${state.query}"`
  }
  return undefined
}

const HeaderSearch = ({ hasItemDrawer }: Props) => {
  const router = useRouter()
  const listId = useId()
  const [value, setValue] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const { state, search } = useItemSearch()

  const results = state.status === 'done' ? state.results : []
  // The first result is active until another one is chosen
  const activeIndex = Math.max(
    0,
    results.findIndex((r) => r.id === activeId),
  )
  const active = results.at(activeIndex)
  const message = messageFor(state)
  const isShown =
    isOpen && state.status !== 'idle' && state.status !== 'waiting'
  const hasList = isShown && !message
  const optionId = (resultId: string) => `${listId}-${resultId}`
  const activeOptionId = hasList && active ? optionId(active.id) : undefined

  useEffect(() => {
    if (activeOptionId) {
      document.getElementById(activeOptionId)?.scrollIntoView({
        block: 'nearest',
      })
    }
  }, [activeOptionId])

  const change = (next: string) => {
    setValue(next)
    setIsOpen(true)
    search(next)
  }

  const choose = (result: SearchResult) => {
    setActiveId(result.id)
    setIsOpen(false)
    if (hasItemDrawer) pushItem(router, result.id)
    else router.push(`/${itemHref(result.id)}`)
  }

  const move = (step: number) => {
    if (!isOpen) return setIsOpen(true)
    if (results.length === 0) return
    setActiveId(
      results[(activeIndex + step + results.length) % results.length].id,
    )
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // Enter or Escape while composing with an IME belongs to the IME
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      move(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter' && hasList && active) {
      event.preventDefault()
      choose(active)
    } else if (event.key === 'Escape') {
      // A search field clears itself on Escape; the first one only closes
      event.preventDefault()
      if (isShown) setIsOpen(false)
      else if (value) change('')
    }
  }

  return (
    <div className="relative mt-4">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        role="combobox"
        aria-label="Search items"
        aria-autocomplete="list"
        aria-expanded={hasList}
        aria-controls={hasList ? listId : undefined}
        aria-activedescendant={activeOptionId}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search content, titles, tags, types…"
        className="h-10 pl-9"
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => setIsOpen(false)}
        data-item-opener
      />
      {isShown && (
        <SearchList
          listId={listId}
          results={results}
          activeId={active?.id}
          message={message}
          optionId={optionId}
          onChoose={choose}
          onHover={setActiveId}
        />
      )}
      <p role="status" className="sr-only">
        {isShown ? (message ?? pluralize(results.length, 'result')) : ''}
      </p>
    </div>
  )
}

export default HeaderSearch
