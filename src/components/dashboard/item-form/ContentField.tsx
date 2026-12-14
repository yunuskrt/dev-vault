'use client'

import React from 'react'
import { useCodeEditor } from '@/hooks/useCodeEditor'
import { fieldAria } from '@/lib/field-aria'
import { CODE_EDITOR_HINT } from '@/lib/messages'
import CodeTextarea from '@/components/dashboard/item-form/CodeTextarea'
import FormField from '@/components/dashboard/item-form/FormField'
import MarkdownEditor from '@/components/dashboard/item-form/MarkdownEditor'

type Props = {
  id: string
  value: string
  error?: string
  // Code gets the code editor, the rest the Markdown one
  isCode: boolean
  language: string
  isDisabled: boolean
  onChange: (value: string) => void
}

const LABEL = 'Content'

const ContentField = ({
  id,
  value,
  error,
  isCode,
  language,
  isDisabled,
  onChange,
}: Props) => {
  const { Editor, hasFailed } = useCodeEditor(isCode)
  const hint = isCode && !hasFailed ? CODE_EDITOR_HINT : undefined
  const props = {
    id,
    value,
    language,
    aria: fieldAria(id, error, hint),
    onChange,
  }

  return (
    <FormField id={id} label={LABEL} error={error} hint={hint}>
      {!isCode ? (
        <MarkdownEditor {...props} isReadOnly={isDisabled} />
      ) : Editor ? (
        <Editor {...props} label={LABEL} isReadOnly={isDisabled} />
      ) : (
        // Typing here would lose the cursor once the editor takes over
        <CodeTextarea
          {...props}
          label={LABEL}
          isReadOnly={isDisabled || !hasFailed}
        />
      )}
    </FormField>
  )
}

export default ContentField
