'use client'

import React, { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  isSaving: boolean
  error: string | null
}

const SaveStatus = ({ isSaving, error }: Props) => {
  const ref = useRef<HTMLParagraphElement>(null)

  // The message adds a line at the end, below what the drawer shows
  useEffect(() => {
    if (isSaving || error === null) return

    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [isSaving, error])

  return (
    <p
      ref={ref}
      role="status"
      className={cn(
        'scroll-m-4 text-sm wrap-anywhere',
        error ? 'text-destructive' : 'text-muted-foreground',
      )}
    >
      {isSaving ? 'Saving…' : error}
    </p>
  )
}

export default SaveStatus
