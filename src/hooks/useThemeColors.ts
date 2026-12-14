'use client'

import { useEffect, useState } from 'react'
import {
  loadThemeColors,
  type ThemeColors,
} from '@/lib/code-editor/theme-colors'
import type { EditorThemeId } from '@/types/editor-settings'

const NO_COLORS: ThemeColors = {}

// The last theme stays until the next one has loaded
export const useThemeColors = (theme: EditorThemeId): ThemeColors => {
  const [colors, setColors] = useState(NO_COLORS)

  useEffect(() => {
    let isCurrent = true
    const apply = (next: ThemeColors) => {
      if (isCurrent) setColors(next)
    }

    loadThemeColors(theme)
      .then(apply)
      // Without colours the code can still be edited
      .catch(() => apply(NO_COLORS))

    return () => {
      isCurrent = false
    }
  }, [theme])

  return colors
}
