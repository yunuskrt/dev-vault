'use client'

import React from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'

type Props = {
  summary: string
  current: string
  // A form shows the current one in its own field, just above
  isCurrentShown?: boolean
  isSaving?: boolean
  error?: string | null
  onUse: () => void
  onDismiss: () => void
}

const SummaryChoice = ({
  summary,
  current,
  isCurrentShown = true,
  isSaving = false,
  error = null,
  onUse,
  onDismiss,
}: Props) => {
  const hasCurrent = current.trim() !== ''

  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-3 text-sm">
        {hasCurrent && isCurrentShown && (
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">Current</dt>
            <dd className="wrap-anywhere text-muted-foreground">{current}</dd>
          </div>
        )}
        <div className="flex flex-col gap-1 rounded-md border border-border bg-background/50 p-3">
          <dt className="text-xs text-muted-foreground">Suggested</dt>
          {/* An answer is untrusted text, so only ever a text node */}
          <dd className="wrap-anywhere">{summary}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="button"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={onUse}
        >
          {isSaving && <LoaderCircle className="animate-spin" />}
          {hasCurrent ? 'Use suggested' : 'Use as description'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={onDismiss}
        >
          {hasCurrent ? 'Keep current' : 'Dismiss'}
        </Button>
        <p
          role="status"
          className={cn(
            'text-sm wrap-anywhere',
            error ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {isSaving ? 'Saving…' : error}
        </p>
      </div>
    </div>
  )
}

export default SummaryChoice
