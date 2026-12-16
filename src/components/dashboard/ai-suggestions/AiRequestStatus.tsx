'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { AI_RETRY_CODES } from '@/types/ai'

type Props = {
  // Its state, and its Cancel
  suggestion: Pick<AiSuggestion<unknown>, 'state' | 'cancelId' | 'cancel'>
  message: string
  // Read out, but not shown: the result itself shows below
  isMessageHidden?: boolean
  onRetry: () => void
}

const AiRequestStatus = ({
  suggestion,
  message,
  isMessageHidden = false,
  onRetry,
}: Props) => {
  const { state, cancelId, cancel } = suggestion
  const isFailed = state.status === 'failed'
  const canRetry = isFailed && AI_RETRY_CODES.includes(state.error.code)

  return (
    // Always on the page, so a screen reader hears each new message
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2',
        (state.status === 'idle' || isMessageHidden) && 'sr-only',
      )}
    >
      <p
        role="status"
        className={cn(
          'text-sm wrap-anywhere',
          isFailed ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {message}
      </p>
      {state.status === 'running' && (
        <Button
          type="button"
          id={cancelId}
          variant="ghost"
          size="sm"
          className={TOUCH_SIZE}
          onClick={cancel}
        >
          Cancel
        </Button>
      )}
      {canRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  )
}

export default AiRequestStatus
