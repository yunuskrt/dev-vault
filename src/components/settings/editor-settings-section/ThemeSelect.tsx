'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EDITOR_THEME_IDS, EDITOR_THEMES } from '@/lib/code-editor/themes'
import type { EditorThemeId } from '@/types/editor-settings'

type Props = {
  id: string
  value: EditorThemeId
  onChange: (value: EditorThemeId) => void
}

const ThemeSelect = ({ id, value, onChange }: Props) => {
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as EditorThemeId)}
    >
      <SelectTrigger id={id} className="w-full sm:w-36">
        {/* SelectValue is empty in server HTML: code-notes.md § UI libraries */}
        <SelectValue>{EDITOR_THEMES[value].label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {EDITOR_THEME_IDS.map((theme) => (
          <SelectItem key={theme} value={theme}>
            {EDITOR_THEMES[theme].label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default ThemeSelect
