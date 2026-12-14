'use client'

import React from 'react'
import { Copy } from 'lucide-react'
import { copyText } from '@/lib/copy-text'

type Props = {
  text: string
  label: string
}

const CopyButton = ({ text, label }: Props) => {
  return (
    <button
      type="button"
      onClick={() => copyText(text)}
      aria-label={`Copy ${label}`}
      className="-m-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Copy className="size-3.5" />
    </button>
  )
}

export default CopyButton
