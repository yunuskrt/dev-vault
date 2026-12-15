'use client'

import React, { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { goToItem } from '@/hooks/useItemParam'
import { useItemSearch } from '@/hooks/useItemSearch'
import { pluralize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ItemSearchState, SearchResult } from '@/types/search'
import SearchList from '@/components/dashboard/main-header/header-search/SearchList'
import ShortcutButton from '@/components/dashboard/main-header/header-search/ShortcutButton'

type Props = {}

const messageFor = (state: ItemSearchState): string | undefined => {
  if (state.status === 'slow') return 'Searching…'
  if (state.status === 'error') return state.message
  if (state.status === 'done' && state.results.length === 0) {
    return `No items match "${state.query}"`
  }
  return undefined
}

const HeaderSearch = ({}: Props) => {
  const router = useRouter()
  const listId = useId()
  const [value, setValue] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const { state, search, waitForAnswer, stopWaiting } = useItemSearch()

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

  const close = () => {
    stopWaiting()
    setIsOpen(false)
  }

  const choose = (result: SearchResult) => {
    setActiveId(result.id)
    close()
    goToItem(router, result.id)
  }

  // The results on screen can still belong to the text before
  const chooseActive = () => {
    const isWaiting = waitForAnswer((found) => {
      const result = found.find((r) => r.id === activeId) ?? found.at(0)
      if (result) choose(result)
    })
    if (!isWaiting && hasList && active) choose(active)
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
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault()
      chooseActive()
    } else if (event.key === 'Escape') {
      // A search field clears itself on Escape; the first one only closes
      event.preventDefault()
      if (isShown) close()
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
        className={cn('h-10 pl-9', !value && 'pr-18 pointer-coarse:pr-3')}
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={close}
        data-item-opener
      />
      {!value && <ShortcutButton />}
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
