'use client'

import React, { useId, useRef } from 'react'
import { Copy, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useShowOnArrival } from '@/hooks/useShowOnArrival'
import { copyText } from '@/lib/copy-text'
import { TOUCH_SIZE } from '@/lib/touch'
import MarkdownContent from '@/components/dashboard/item-drawer/MarkdownContent'

type Props = {
  heading: string
  text: string
  // What it is, for the names of its buttons
  name: 'explanation' | 'answer'
  onClose: () => void
}

const AiAnswer = ({ heading, text, name, onClose }: Props) => {
  const headingId = useId()
  const ref = useRef<HTMLElement>(null)
  useShowOnArrival(ref)

  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      className="flex min-w-0 scroll-m-4 flex-col gap-3 rounded-md border border-border bg-background/50 p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h4
          id={headingId}
          className="min-w-0 flex-1 basis-40 pt-1 text-sm font-medium wrap-anywhere"
        >
          {heading}
        </h4>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={TOUCH_SIZE}
            aria-label={`Copy ${name}`}
            onClick={() => copyText(text)}
          >
            <Copy />
            Copy
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={TOUCH_SIZE}
            aria-label={`Close ${name}`}
            onClick={onClose}
          >
            <X />
            Close
          </Button>
        </div>
      </div>
      <MarkdownContent content={text} isNested />
    </section>
  )
}

export default AiAnswer
