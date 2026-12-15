import React from 'react'
import { Input } from '@/components/ui/input'
import { fieldAria } from '@/lib/field-aria'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  onChange: (value: string) => void
  action?: React.ReactNode
  footer?: React.ReactNode
}

const HINT = 'Separate tags with commas.'

const TagsField = ({ id, value, error, onChange, action, footer }: Props) => {
  return (
    <FormField
      id={id}
      label="Tags"
      error={error}
      hint={HINT}
      action={action}
      footer={footer}
    >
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
