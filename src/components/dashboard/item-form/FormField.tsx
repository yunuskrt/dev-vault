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
  // Beside the label, such as an AI button
  action?: React.ReactNode
  // Under the field and its message, such as AI suggestions
  footer?: React.ReactNode
  children: React.ReactNode
}

const FormField = ({
  id,
  label,
  error,
  hint,
  action,
  footer,
  children,
}: Props) => {
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-2">
      {action ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor={id}>{label}</Label>
          {action}
        </div>
      ) : (
        <Label htmlFor={id}>{label}</Label>
      )}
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
      {footer}
    </div>
  )
}

export default FormField
