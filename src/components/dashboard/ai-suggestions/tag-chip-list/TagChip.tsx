'use client'

import React from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const ICON_SIZE = 'size-7 pointer-coarse:size-11'

type Props = {
  tag: string
  acceptId: string
  // Only for a chip that is turned on and off, then saved
  isAccepted?: boolean
  isDisabled?: boolean
  onToggle: () => void
  onReject: () => void
}

const TagChip = ({
  tag,
  acceptId,
  isAccepted,
  isDisabled = false,
  onToggle,
  onReject,
}: Props) => {
  return (
    <li
      className={cn(
        'flex max-w-full items-center gap-0.5 rounded-md border pl-2.5 text-sm',
        isAccepted ? 'border-primary bg-primary/10' : 'border-border',
      )}
    >
      <span className="min-w-0 wrap-anywhere">#{tag}</span>
      <Button
        type="button"
        id={acceptId}
        variant="ghost"
        size="icon"
        className={cn(ICON_SIZE, isAccepted && 'text-primary')}
        aria-label={`Accept #${tag}`}
        aria-pressed={isAccepted}
        disabled={isDisabled}
        onClick={onToggle}
      >
        <Check />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={ICON_SIZE}
        aria-label={`Reject #${tag}`}
        disabled={isDisabled}
        onClick={onReject}
      >
        <X />
      </Button>
    </li>
  )
}

export default TagChip
