'use client'

import React, { useCallback, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'

type Props = {
  // Null when the file is missing
  url: string | null
}

const Thumbnail = ({ url }: Props) => {
  const [hasFailed, setHasFailed] = useState(false)

  // It can fail before the page is ready to hear `onError`
  const checkLoaded = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) image.decode().catch(() => setHasFailed(true))
  }, [])

  return (
    <div className="flex aspect-video w-full items-center justify-center overflow-hidden bg-muted">
      {url && !hasFailed ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/image keeps a copy
        <img
          ref={checkLoaded}
          src={url}
          // The title is right under it
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          onError={() => setHasFailed(true)}
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
          <ImageIcon aria-hidden="true" className="size-6" />
          {url ? 'No preview' : 'Missing'}
        </div>
      )}
    </div>
  )
}

export default Thumbnail
