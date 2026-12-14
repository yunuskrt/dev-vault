'use client'

import { useEffect, useState, type ComponentType } from 'react'
import type { CodeFieldProps } from '@/types/item-form'

type Editor = ComponentType<CodeFieldProps>

type CodeEditorState = {
  // Null while it loads, or when it couldn't be loaded
  Editor: Editor | null
  hasFailed: boolean
}

// Kept once loaded, so the next form shows it at once
let loaded: Editor | null = null

// Loaded with the first form that has code, never with the page
export const useCodeEditor = (isNeeded: boolean): CodeEditorState => {
  const [Editor, setEditor] = useState<Editor | null>(() => loaded)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    if (!isNeeded || Editor) return

    let isCurrent = true
    import('@/components/dashboard/item-form/CodeEditor')
      .then(({ default: component }) => {
        loaded = component
        if (!isCurrent) return
        setEditor(() => component)
        setHasFailed(false)
      })
      // The plain text box stays, and the next form tries again
      .catch(() => {
        if (isCurrent) setHasFailed(true)
      })

    return () => {
      isCurrent = false
    }
  }, [isNeeded, Editor])

  return { Editor, hasFailed }
}
