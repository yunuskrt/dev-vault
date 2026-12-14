import React from 'react'
import { Textarea } from '@/components/ui/textarea'
import type { CodeFieldProps } from '@/types/item-form'

type Props = CodeFieldProps

// While the editor loads, and in its place when it can't be loaded
const CodeTextarea = ({ id, value, isReadOnly, aria, onChange }: Props) => {
  return (
    <Textarea
      id={id}
      value={value}
      readOnly={isReadOnly}
      onChange={(event) => onChange(event.target.value)}
      rows={8}
      spellCheck={false}
      wrap="off"
      className="max-h-100 min-h-40 font-mono text-sm md:text-sm"
      {...aria}
    />
  )
}

export default CodeTextarea
