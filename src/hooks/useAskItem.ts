'use client'

import { useRef, useState } from 'react'
import { useAiSuggestion } from '@/hooks/useAiSuggestion'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { useFocusLater } from '@/hooks/useFocusLater'
import type { AiAnswer, AiQuestionInput } from '@/types/ai'

export type AskItem = AiSuggestion<AiAnswer, AiQuestionInput> & {
  fieldId: string
  isOpen: boolean
  open: () => void
}

// The question field, its request and the focus between them
export const useAskItem = (idPrefix: string): AskItem => {
  const answer = useAiSuggestion<AiAnswer, AiQuestionInput>(
    '/api/ai/ask',
    `${idPrefix}-send`,
  )
  const [isOpen, setIsOpen] = useState(false)
  const focusLater = useFocusLater(useRef<string | null>(null))
  const fieldId = `${idPrefix}-question`

  return {
    ...answer,
    fieldId,
    isOpen,
    open: () => {
      if (!answer.checkKey()) return
      if (isOpen) {
        document.getElementById(fieldId)?.focus()
        return
      }
      setIsOpen(true)
      focusLater(fieldId)
    },
  }
}
