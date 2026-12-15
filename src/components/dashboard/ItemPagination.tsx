'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { focusMain } from '@/lib/focus-main'
import {
  DEFAULT_PAGE_SIZE,
  withPage,
  type Page,
  type PageSize,
} from '@/lib/item-list-params'
import PageLink from '@/components/dashboard/item-pagination/PageLink'
import PageSizeSelect from '@/components/dashboard/item-pagination/PageSizeSelect'

type Props = {
  list: Page<unknown>
  pageSize: PageSize
}

const ItemPagination = ({ list, pageSize }: Props) => {
  const { page, pageCount, total, range } = list
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const shownPage = useRef(page)

  // On the last page Next is disabled, and the focus on it is lost
  useEffect(() => {
    if (shownPage.current === page) return

    shownPage.current = page
    if (document.activeElement === document.body) focusMain()
  }, [page])

  if (total <= DEFAULT_PAGE_SIZE) return null

  const pageHref = (target: number): string =>
    `${pathname}${withPage(search, target)}`

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {pageCount > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3">
          <PageLink
            label="Previous"
            href={page > 1 ? pageHref(page - 1) : null}
          />
          <span role="status" className="text-sm">
            Page {page} of {pageCount}
          </span>
          <PageLink
            label="Next"
            href={page < pageCount ? pageHref(page + 1) : null}
          />
        </nav>
      )}

      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">
          {range} of {total}
        </span>
        <PageSizeSelect size={pageSize} />
      </div>
    </div>
  )
}

export default ItemPagination
