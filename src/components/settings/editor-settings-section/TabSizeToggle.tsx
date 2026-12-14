'use client'

import React from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TAB_SIZES } from '@/lib/editor-settings'
import type { TabSize } from '@/types/editor-settings'

type Props = {
  id: string
  value: TabSize
  onChange: (value: TabSize) => void
}

const TabSizeToggle = ({ id, value, onChange }: Props) => {
  const change = (next: string) => {
    // Empty when the chosen one is pressed again
    const size = TAB_SIZES.find((candidate) => String(candidate) === next)
    if (size) onChange(size)
  }

  return (
    <ToggleGroup
      id={id}
      type="single"
      variant="outline"
      value={String(value)}
      onValueChange={change}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-hint`}
    >
      {TAB_SIZES.map((size) => (
        <ToggleGroupItem key={size} value={String(size)} className="min-w-10">
          {size}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export default TabSizeToggle
