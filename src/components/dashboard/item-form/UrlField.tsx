import React from 'react'
import { Input } from '@/components/ui/input'
import { fieldAria } from '@/lib/field-aria'
import { withWebScheme } from '@/lib/item-form'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  onChange: (value: string) => void
}

const UrlField = ({ id, value, error, onChange }: Props) => {
  return (
    <FormField id={id} label="Address" error={error}>
      <Input
        id={id}
        type="url"
        inputMode="url"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          const next = withWebScheme(value)
          if (next !== value) onChange(next)
        }}
        placeholder="https://"
        autoComplete="off"
        spellCheck={false}
        className="h-9"
        {...fieldAria(id, error)}
      />
    </FormField>
  )
}

export default UrlField
