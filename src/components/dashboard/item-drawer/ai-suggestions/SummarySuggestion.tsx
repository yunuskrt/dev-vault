'use client'

import React from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSuggestionSave } from '@/hooks/useSuggestionSave'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'

type Props = {
  item: DashboardItem
  summary: string
  onDismiss: () => void
  onSaved: () => void
}

const SummarySuggestion = ({ item, summary, onDismiss, onSaved }: Props) => {
  const { isSaving, error, save } = useSuggestionSave(item)
  const current = item.description?.trim() ?? ''

  return (
    <div className="mt-3 flex flex-col gap-3">
      <dl className="flex flex-col gap-3 text-sm">
        {current && (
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
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={() => save({ description: summary }, onSaved)}
        >
          {isSaving && <LoaderCircle className="animate-spin" />}
          {current ? 'Use suggested' : 'Use as description'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={onDismiss}
        >
          {current ? 'Keep current' : 'Dismiss'}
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

export default SummarySuggestion
