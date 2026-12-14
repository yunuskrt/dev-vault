'use client'

import React from 'react'
import { useCodeEditor } from '@/hooks/useCodeEditor'
import { fieldAria } from '@/lib/field-aria'
import { CODE_EDITOR_HINT } from '@/lib/messages'
import type { TabSize } from '@/types/editor-settings'
import CodeTextarea from '@/components/dashboard/item-form/CodeTextarea'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  tabSize: TabSize
  // Null while the sample shows. It's never saved
  typedText: string | null
  onType: (text: string | null) => void
}

const ID = 'editor-preview'
const LABEL = 'Preview'

const SAMPLE = `type Note = {
  title: string
  tags: string[]
}

// This line is long on purpose, so that you can see what happens to it when you wrap long lines
export const findByTag = (notes: Note[], tag: string): Note[] => {
  return notes.filter((note) => {
    return note.tags.includes(tag)
  })
}
`

// The editor follows the text, so the sample changes with the setting
const indentSample = (tabSize: TabSize): string =>
  SAMPLE.replace(/^(?: {2})+/gm, (indent) =>
    ' '.repeat((indent.length / 2) * tabSize),
  )

const EditorPreview = ({ tabSize, typedText, onType }: Props) => {
  const { Editor, hasFailed } = useCodeEditor(true)
  const sample = indentSample(tabSize)
  const hint = hasFailed ? undefined : CODE_EDITOR_HINT

  const props = {
    id: ID,
    label: LABEL,
    value: typedText ?? sample,
    language: 'typescript',
    aria: fieldAria(ID, undefined, hint),
    // The editor also reports a sample that was set from here
    onChange: (text: string) => onType(text === sample ? null : text),
  }

  return (
    <FormField id={ID} label={LABEL} hint={hint}>
      {Editor ? (
        <Editor {...props} isReadOnly={false} />
      ) : (
        <CodeTextarea {...props} isReadOnly={!hasFailed} />
      )}
    </FormField>
  )
}

export default EditorPreview
