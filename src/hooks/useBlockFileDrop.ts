'use client'

import { useEffect } from 'react'
import { holdsFiles } from '@/lib/dropped-file'

// The code editor takes a dropped text file as text
const isEditor = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest('[contenteditable="true"]') !== null

// A file dropped anywhere else makes the browser leave the page for it
export const useBlockFileDrop = (isActive: boolean): void => {
  useEffect(() => {
    if (!isActive) return

    const block = (event: DragEvent) => {
      // An area that takes the file has already said so
      if (event.defaultPrevented || !holdsFiles(event.dataTransfer)) return
      if (isEditor(event.target)) return

      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none'
    }

    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [isActive])
}
