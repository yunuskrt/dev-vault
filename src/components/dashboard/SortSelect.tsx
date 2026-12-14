'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type SortOption<T extends string> = {
  readonly id: T
  readonly label: string
}

type Props<T extends string> = {
  value: T
  onChange: (value: T) => void
  options: readonly SortOption<T>[]
  label: string
}

const SortSelect = <T extends string>({
  value,
  onChange,
  options,
  label,
}: Props<T>) => {
  // SelectValue is empty in server HTML: code-notes.md § UI libraries
  const selectedLabel = options.find((option) => option.id === value)?.label

  return (
    <Select value={value} onValueChange={(next) => onChange(next as T)}>
      <SelectTrigger size="sm" className="w-48" aria-label={label}>
        <SelectValue>{selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default SortSelect
