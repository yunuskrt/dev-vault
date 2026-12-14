'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ITEM_TYPE_IDS, ITEM_TYPE_META } from '@/lib/item-types'
import type { ItemTypeId } from '@/types/vault'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: ItemTypeId
  onChange: (value: ItemTypeId) => void
}

const TypeField = ({ id, value, onChange }: Props) => {
  const { icon: Icon, color, label } = ITEM_TYPE_META[value]

  return (
    <FormField id={id} label="Type">
      <Select
        value={value}
        onValueChange={(next) => {
          const type = ITEM_TYPE_IDS.find((id) => id === next)
          if (type) onChange(type)
        }}
      >
        <SelectTrigger id={id} className="w-full sm:w-48">
          {/* SelectValue is empty in server HTML: code-notes.md § UI libraries */}
          <SelectValue>
            <Icon aria-hidden="true" style={{ color }} />
            {label}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {ITEM_TYPE_IDS.map((type) => {
            const meta = ITEM_TYPE_META[type]
            return (
              <SelectItem key={type} value={type}>
                <meta.icon aria-hidden="true" style={{ color: meta.color }} />
                {meta.label}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </FormField>
  )
}

export default TypeField
