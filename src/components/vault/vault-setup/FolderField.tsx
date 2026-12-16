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
  // What the folder must be for this choice
  hint: string
  // Made already, so another folder would not help
  isLocked?: boolean
}

const FolderField = ({
  form,
  idPrefix,
  label,
  hint,
  isLocked = false,
}: Props) => {
  const id = fieldId(idPrefix, 'folder')
  const shownHint = form.isChecking ? 'Checking the folder…' : hint

  return (
    <FormField
      id={id}
      label={label}
      error={form.errors.folder}
      hint={shownHint}
    >
      <Input
        id={id}
        value={form.folder}
        readOnly={isLocked || form.working !== null}
        onChange={(event) => form.setFolder(event.target.value)}
        // Checked on leaving, as each check reads the disk
        onBlur={() => {
          const isIdle = form.check === null && form.working === null
          if (isIdle && !isLocked) form.checkFolder({ isQuiet: true })
        }}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="h-9 font-mono"
        {...fieldAria(id, form.errors.folder, shownHint)}
      />
    </FormField>
  )
}

export default FolderField
