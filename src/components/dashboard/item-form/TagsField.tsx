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

const HINT = 'Separate tags with commas.'

const TagsField = ({ id, value, error, onChange }: Props) => {
  return (
    <FormField id={id} label="Tags" error={error} hint={HINT}>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="react, hooks"
        autoComplete="off"
        autoCapitalize="none"
        className="h-9"
        {...fieldAria(id, error, HINT)}
      />
    </FormField>
  )
}

export default TagsField
