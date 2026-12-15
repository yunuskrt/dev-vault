'use client'

import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

// Why not `cmdk` itself: context/docs/code-notes.md § Command palette

type Options = {
  // Of every row that can run, in the order on screen
  values: string[]
  query: string
}

const findRow = (list: HTMLElement | null, value: string) =>
  list?.querySelector(`[cmdk-item][data-value="${CSS.escape(value)}"]`)

// The first row is marked until the user moves the mark
export const usePaletteMark = ({ values, query }: Options) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useState<string | null>(null)

  // Forgotten, so the mark doesn't jump when the row comes back
  const isGone = chosen !== null && !values.includes(chosen)
  if (isGone) setChosen(null)

  const isFirst = chosen === null || isGone
  const marked = isFirst ? (values.at(0) ?? '') : chosen

  // On every render, as a row that comes back has a new id
  useLayoutEffect(() => {
    const id = findRow(listRef.current, marked)?.id

    if (id) inputRef.current?.setAttribute('aria-activedescendant', id)
    else inputRef.current?.removeAttribute('aria-activedescendant')
  })

  // Not for every move: a list that scrolls under the mouse moves the mark
  const showMarked = useEffectEvent(() => {
    if (isFirst) listRef.current?.scrollTo({ top: 0 })
    else findRow(listRef.current, marked)?.scrollIntoView({ block: 'nearest' })
  })
  useLayoutEffect(() => showMarked(), [query, isFirst])

  return { marked, isFirst, setChosen, inputRef, listRef }
}
