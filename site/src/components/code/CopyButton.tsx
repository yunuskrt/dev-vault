'use client'

import React, { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@/components/ui/button'

type Props = {
  text: string
  label?: string
}

type CopyState = 'idle' | 'copied' | 'failed'

const RESET_MS = 2000

const MESSAGES: Record<CopyState, string> = {
  idle: '',
  copied: 'Copied',
  failed: "Couldn't copy",
}

const CopyButton = ({ text, label = 'Copy' }: Props) => {
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), RESET_MS)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <span className="flex shrink-0 items-center">
      <span
        aria-live="polite"
        className="text-xs text-muted-foreground not-empty:mr-1.5"
      >
        {MESSAGES[state]}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={copy}
        aria-label={label}
      >
        {state === 'copied' ? (
          <Check aria-hidden="true" className="text-primary-text" />
        ) : (
          <Copy aria-hidden="true" />
        )}
      </Button>
    </span>
  )
}

export default CopyButton
