import React from 'react'
import { Label } from '@/components/ui/label'
import { fieldMessageId } from '@/lib/field-aria'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  label: string
  error?: string
  // Shown until there is an error, which takes its place
  hint?: string
  children: React.ReactNode
}

const FormField = ({ id, label, error, hint, children }: Props) => {
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {message && (
        <p
          id={fieldMessageId(id)}
          className={cn(
            'text-sm wrap-anywhere',
            error ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {message}
        </p>
      )}
    </div>
  )
}

export default FormField
