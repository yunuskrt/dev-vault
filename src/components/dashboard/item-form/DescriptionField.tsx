import React from 'react'
import { Textarea } from '@/components/ui/textarea'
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

const DescriptionField = ({
  id,
  value,
  error,
  onChange,
  action,
  footer,
}: Props) => {
  return (
    <FormField
      id={id}
      label="Description"
      error={error}
      action={action}
      footer={footer}
    >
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
