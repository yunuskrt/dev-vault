import React from 'react'
import { Input } from '@/components/ui/input'
import { fieldAria } from '@/lib/field-aria'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  onChange: (value: string) => void
}

const TitleField = ({ id, value, error, onChange }: Props) => {
  return (
    <FormField id={id} label="Title" error={error}>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        className="h-9"
        {...fieldAria(id, error)}
      />
    </FormField>
  )
}

export default TitleField
