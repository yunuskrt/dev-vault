'use client'

import React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { itemHref, openItem } from '@/hooks/useItemParam'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
}

// Covers the whole card through ::after. Buttons need `relative z-10`
const CardLink = ({ item }: Props) => {
  const searchParams = useSearchParams()

  return (
    <Link
      href={itemHref(item.id, searchParams)}
      prefetch={false}
      onNavigate={(event) => {
        // The page already has the item, so the server isn't needed
        event.preventDefault()
        openItem(item.id)
      }}
      className="block truncate after:absolute after:inset-0 after:rounded-[inherit] hover:underline"
    >
      {item.title}
    </Link>
  )
}

export default CardLink
