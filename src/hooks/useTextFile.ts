'use client'

import { useEffect, useState } from 'react'
import { loadTextFile, type TextFile } from '@/lib/text-file'

// Null while it loads. The address changes when the file does
export const useTextFile = (url: string): TextFile | null => {
  const [file, setFile] = useState<TextFile | null>(null)

  useEffect(() => {
    const request = new AbortController()

    void loadTextFile(url, request.signal).then((loaded) => {
      if (!request.signal.aborted) setFile(loaded)
    })

    return () => request.abort()
  }, [url])

  return file
}
