import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import { fieldAria } from '@/lib/field-aria'
import { cn } from '@/lib/utils'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  value: string
  error?: string
  // Code keeps its own line breaks, so long lines scroll
  isCode: boolean
  onChange: (value: string) => void
}

const ContentField = ({ id, value, error, isCode, onChange }: Props) => {
  return (
    <FormField id={id} label="Content" error={error}>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={8}
        spellCheck={!isCode}
        wrap={isCode ? 'off' : undefined}
        className={cn('max-h-[50dvh] min-h-40', isCode && 'font-mono')}
        {...fieldAria(id, error)}
      />
    </FormField>
  )
}

export default ContentField
