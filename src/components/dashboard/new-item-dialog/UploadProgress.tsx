'use client'

import React, { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  fileName: string
  percent: number
}

const UploadProgress = ({ fileName, percent }: Props) => {
  const bar = useRef<HTMLDivElement>(null)
  const isSent = percent === 100
  const status = isSent ? 'Saving…' : `Uploading ${fileName}`

  // Save lost the focus. Not to Cancel: a second Enter would press it
  useEffect(() => {
    bar.current?.focus()
  }, [])

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3 text-sm">
      <div className="flex justify-between gap-3">
        <p className="min-w-0 truncate">{status}</p>
        {!isSent && (
          <p className="text-muted-foreground tabular-nums">{percent}%</p>
        )}
      </div>
      <div
        ref={bar}
        tabIndex={-1}
        role="progressbar"
        aria-label={`Uploading ${fileName}`}
        aria-valuenow={percent}
        aria-valuetext={isSent ? 'Saving' : `${percent}%`}
        className="h-1.5 overflow-hidden rounded-full bg-muted outline-none"
      >
        <div
          className={cn(
            'h-full bg-primary transition-[width]',
            isSent && 'animate-pulse',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      {/* Every percent would be read out, so only each quarter is */}
      <p role="status" className="sr-only">
        {isSent ? 'Saving' : `${Math.floor(percent / 25) * 25}% uploaded`}
      </p>
    </div>
  )
}

export default UploadProgress
