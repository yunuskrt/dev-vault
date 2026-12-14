'use client'

import React, { useCallback, useState } from 'react'

type Props = {
  file: File
}

const FilePreview = ({ file }: Props) => {
  const [hasFailed, setHasFailed] = useState(false)

  // The address keeps the file in memory until it is given back
  const showFile = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file)
      image.src = url
      return () => URL.revokeObjectURL(url)
    },
    [file],
  )

  if (hasFailed) {
    return <p className="text-sm text-muted-foreground">No preview</p>
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- not on the server yet
    <img
      ref={showFile}
      alt=""
      className="max-h-40 max-w-full rounded-md object-contain"
      onError={() => setHasFailed(true)}
    />
  )
}

export default FilePreview
