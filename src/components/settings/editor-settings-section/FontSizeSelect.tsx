'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from '@/lib/editor-settings'

type Props = {
  id: string
  value: number
  onChange: (value: number) => void
}

const FONT_SIZES = Array.from(
  { length: MAX_FONT_SIZE - MIN_FONT_SIZE + 1 },
  (_, index) => MIN_FONT_SIZE + index,
)

const FontSizeSelect = ({ id, value, onChange }: Props) => {
  return (
    <Select
      value={String(value)}
      onValueChange={(next) => onChange(Number(next))}
    >
      <SelectTrigger id={id} className="w-full sm:w-28">
        {/* SelectValue is empty in server HTML: code-notes.md § UI libraries */}
        <SelectValue>{value} px</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {FONT_SIZES.map((size) => (
          <SelectItem key={size} value={String(size)}>
            {size} px
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default FontSizeSelect
