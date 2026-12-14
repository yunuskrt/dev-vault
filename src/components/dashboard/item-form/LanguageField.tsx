'use client'

import React, { useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { fieldAria } from '@/lib/field-aria'
import { LANGUAGES } from '@/lib/languages'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  onChange: (value: string) => void
}

const LanguageField = ({ id, value, error, onChange }: Props) => {
  // A hand-written file may name another, which stays on offer
  const [ownValue] = useState(value)
  const options = LANGUAGES.some((language) => language.value === ownValue)
    ? LANGUAGES
    : [...LANGUAGES, { value: ownValue, label: ownValue }]

  // SelectValue is empty in server HTML: code-notes.md § UI libraries
  const label =
    options.find((language) => language.value === value)?.label ?? value

  return (
    <FormField id={id} label="Language" error={error}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={id}
          className="w-full sm:w-48"
          {...fieldAria(id, error)}
        >
          <SelectValue>{label}</SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {options.map((language) => (
            <SelectItem key={language.value} value={language.value}>
              {language.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  )
}

export default LanguageField
