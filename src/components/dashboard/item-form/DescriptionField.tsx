import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import { fieldAria } from '@/lib/field-aria'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  onChange: (value: string) => void
}

const DescriptionField = ({ id, value, error, onChange }: Props) => {
  return (
    <FormField id={id} label="Description" error={error}>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        className="max-h-40 min-h-16"
        {...fieldAria(id, error)}
      />
    </FormField>
  )
}

export default DescriptionField
