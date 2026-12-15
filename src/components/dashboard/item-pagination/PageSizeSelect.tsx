'use client'

import React, { startTransition, useOptimistic } from 'react'
import { toast } from 'sonner'
import { setPageSize } from '@/actions/preferences'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PAGE_SIZES,
  parsePageSize,
  withPage,
  type PageSize,
} from '@/lib/item-list-params'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

type Props = {
  size: PageSize
}

const PageSizeSelect = ({ size }: Props) => {
  // The new choice shows at once, the list when the server answers
  const [shownSize, setShownSize] = useOptimistic(size)

  const changeSize = (next: PageSize) => {
    const { pathname, search } = window.location
    const firstPage = `${pathname}${withPage(search, 1)}`

    startTransition(async () => {
      setShownSize(next)
      // First, as the action draws the page that the address asks for
      window.history.replaceState(null, '', firstPage)

      const error = await setPageSize(next).then(
        (result) => result.error,
        () => UNREACHABLE_MESSAGE,
      )
      if (!error) return

      toast.error(error)
      // Unless the user went somewhere else in the meantime
      if (window.location.pathname + window.location.search === firstPage) {
        window.history.replaceState(null, '', `${pathname}${search}`)
      }
    })
  }

  return (
    <Select
      value={String(shownSize)}
      onValueChange={(next) => changeSize(parsePageSize(next))}
    >
      <SelectTrigger
        size="sm"
        className="pointer-coarse:data-[size=sm]:h-11"
        aria-label="Items per page"
      >
        {/* Empty in server HTML: code-notes.md § UI libraries */}
        <SelectValue>{shownSize} per page</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {PAGE_SIZES.map((option) => (
          <SelectItem key={option} value={String(option)}>
            {option} per page
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default PageSizeSelect
