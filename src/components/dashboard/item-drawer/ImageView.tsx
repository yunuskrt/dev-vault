'use client'

import React, { useState } from 'react'
import { cn } from '@/lib/utils'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'

type Props = {
  // Null when the file is missing
  url: string | null
  fileName: string
  alt: string
}

const ImageView = ({ url, fileName, alt }: Props) => {
  const [status, setStatus] = useState<'loading' | 'shown' | 'failed'>(
    'loading',
  )

  if (!url) {
    return (
      <ItemMessage>
        The image is missing from your vault: {fileName}
      </ItemMessage>
    )
  }

  if (status === 'failed') {
    return <ItemMessage>This image can&apos;t be shown: {fileName}</ItemMessage>
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'flex shrink-0 justify-center overflow-hidden rounded-lg border border-border bg-background/50',
        status === 'loading' && 'min-h-48',
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image keeps a copy */}
      <img
        src={url}
        alt={alt}
        className="max-h-[60vh] max-w-full object-contain"
        onLoad={() => setStatus('shown')}
        onError={() => setStatus('failed')}
      />
    </a>
  )
}

export default ImageView
