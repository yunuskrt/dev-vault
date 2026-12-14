import React from 'react'
import { Label } from '@/components/ui/label'

type Props = {
  // The control's id. The label and the hint add to it
  id: string
  label: string
  hint?: string
  children: React.ReactNode
}

const SettingRow = ({ id, label, hint, children }: Props) => {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label id={`${id}-label`} htmlFor={id}>
          {label}
        </Label>
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}

export default SettingRow
