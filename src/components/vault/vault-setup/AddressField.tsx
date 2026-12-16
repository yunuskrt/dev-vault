'use client'

import React from 'react'
import FormField from '@/components/dashboard/item-form/FormField'
import { Input } from '@/components/ui/input'
import { fieldAria } from '@/lib/field-aria'
import { fieldId, type SetupForm } from '@/hooks/useSetupForm'

type Props = {
  form: SetupForm
  idPrefix: string
  label: string
  hint: string
  value: string
  onChange: (value: string) => void
}

const AddressField = ({
  form,
  idPrefix,
  label,
  hint,
  value,
  onChange,
}: Props) => {
  const id = fieldId(idPrefix, 'address')

  return (
    <FormField id={id} label={label} error={form.errors.address} hint={hint}>
      <Input
        id={id}
        value={value}
        readOnly={form.working !== null}
        onChange={(event) => {
          onChange(event.target.value)
          form.clearError('address')
        }}
        placeholder="git@github.com:you/devvault.git"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="h-9 font-mono"
        {...fieldAria(id, form.errors.address, hint)}
      />
    </FormField>
  )
}

export default AddressField
