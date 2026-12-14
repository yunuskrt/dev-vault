'use client'

import React, { startTransition, useOptimistic } from 'react'
import { Pin, Star } from 'lucide-react'
import { toast } from 'sonner'
import { toggleFavorite, togglePinned } from '@/actions/vault'
import { Button } from '@/components/ui/button'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
  flag: 'favorite' | 'pinned'
  // Only the icon, for a card
  isCompact?: boolean
}

const FLAGS = {
  favorite: {
    label: 'Favorite',
    Icon: Star,
    onClass: 'fill-amber-400 text-amber-400',
    save: toggleFavorite,
  },
  pinned: {
    label: 'Pin',
    Icon: Pin,
    onClass: 'fill-current',
    save: togglePinned,
  },
} as const

const FlagButton = ({ item, flag, isCompact = false }: Props) => {
  const { label, Icon, onClass, save } = FLAGS[flag]
  const [isOn, setIsOn] = useOptimistic(item[flag])

  const handleClick = () => {
    startTransition(async () => {
      setIsOn(!isOn)

      try {
        const result = await save({ id: item.id, value: !isOn })
        if (!result.success) toast.error(result.error)
      } catch {
        toast.error(UNREACHABLE_MESSAGE)
      }
    })
  }

  if (isCompact) {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isOn}
        aria-label={`${label} ${item.title}`}
        className={cn(
          '-m-1 shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          // Shown while the card is in use, or always without a mouse
          !isOn &&
            'opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100',
        )}
      >
        <Icon className={cn('size-3.5', isOn && onClass)} />
      </button>
    )
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleClick}
      aria-pressed={isOn}
    >
      <Icon className={cn(isOn && onClass)} />
      {label}
    </Button>
  )
}

export default FlagButton
