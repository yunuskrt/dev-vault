'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FORM_ITEM_TYPES, isFormItemType } from '@/lib/item-form'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { FormItemType } from '@/types/item-form'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: FormItemType
  onChange: (value: FormItemType) => void
}

const TypeField = ({ id, value, onChange }: Props) => {
  const { icon: Icon, color, label } = ITEM_TYPE_META[value]

  return (
    <FormField id={id} label="Type">
      <Select
        value={value}
        onValueChange={(next) => {
          if (isFormItemType(next)) onChange(next)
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
          {FORM_ITEM_TYPES.map((type) => {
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
