'use client'

import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import { useEditorSettings } from '@/hooks/useEditorSettings'
import { toFontSize } from '@/lib/editor-settings'
import type { CodeFieldProps } from '@/types/item-form'

type Props = CodeFieldProps

// While the editor loads, and in its place when it can't be loaded
const CodeTextarea = ({
  id,
  label,
  value,
  isReadOnly,
  aria,
  onChange,
}: Props) => {
  const { fontSize, tabSize, wrapsLines } = useEditorSettings().settings

  return (
    <Textarea
      id={id}
      value={value}
      readOnly={isReadOnly}
      onChange={(event) => onChange(event.target.value)}
      rows={8}
      spellCheck={false}
      wrap={wrapsLines ? 'soft' : 'off'}
      aria-label={label}
      style={{ fontSize: toFontSize(fontSize), tabSize }}
      className="max-h-100 min-h-40 font-mono"
      {...aria}
    />
  )
}

export default CodeTextarea
