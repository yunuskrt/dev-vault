'use client'

import React, { useEffect, useRef } from 'react'
import { LoaderCircle, PlugZap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAiRequest } from '@/hooks/useAiRequest'
import { cn } from '@/lib/utils'
import type { AiConnection, AiRequestState } from '@/types/ai'

const TOUCH_SIZE = 'pointer-coarse:h-11 pointer-coarse:px-4'

const messageFor = (state: AiRequestState<AiConnection>): string => {
  if (state.status === 'running') return 'Testing…'
  if (state.status === 'failed') return state.error.message
  if (state.status === 'done') {
    const time =
      state.data.ms < 100
        ? 'under 0.1 s'
        : `${(state.data.ms / 1000).toFixed(1)} s`
    return `Connected: ${state.data.model} answered in ${time}`
  }
  return ''
}

type Props = {}

const ConnectionTest = ({}: Props) => {
  const { state, run, cancel } = useAiRequest<AiConnection>('/api/ai/test')
  const isRunning = state.status === 'running'
  const testButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const wasRunning = useRef(false)

  // The focused button is disabled or removed, so focus moves with it
  useEffect(() => {
    if (isRunning) cancelButton.current?.focus()
    else if (wasRunning.current && document.activeElement === document.body) {
      testButton.current?.focus()
    }
    wasRunning.current = isRunning
  }, [isRunning])

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          ref={testButton}
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isRunning}
          onClick={() => void run()}
        >
          {isRunning ? <LoaderCircle className="animate-spin" /> : <PlugZap />}
          Test connection
        </Button>
        {isRunning && (
          <Button
            ref={cancelButton}
            variant="ghost"
            size="sm"
            className={TOUCH_SIZE}
            onClick={cancel}
          >
            Cancel
          </Button>
        )}
      </div>
      <p
        role="status"
        className={cn(
          'min-h-5 text-sm',
          state.status === 'failed'
            ? 'text-destructive'
            : 'text-muted-foreground',
        )}
      >
        {messageFor(state)}
      </p>
    </div>
  )
}

export default ConnectionTest
