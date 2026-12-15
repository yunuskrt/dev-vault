'use client'

import { useRef, useState } from 'react'
import { useAiRequest } from '@/hooks/useAiRequest'
import { useFocusLater } from '@/hooks/useFocusLater'
import { useHasAiKey } from '@/hooks/useHasAiKey'
import { useRunFocus } from '@/hooks/useRunFocus'
import { AI_NO_KEY_MESSAGE } from '@/lib/messages'
import type { AiItemInput, AiRequestState } from '@/types/ai'

const NO_KEY: AiRequestState<never> = {
  status: 'failed',
  error: { code: 'NO_KEY', message: AI_NO_KEY_MESSAGE },
}

export type AiSuggestion<T> = {
  state: AiRequestState<T>
  triggerId: string
  cancelId: string
  ask: (input: AiItemInput) => void
  cancel: () => void
  // Its part is gone, so the focus moves: to the trigger unless told
  clear: (focusId?: string) => void
}

// One kind of suggestion, its trigger button and its Cancel
export const useAiSuggestion = <T>(
  url: string,
  triggerId: string,
): AiSuggestion<T> => {
  const hasKey = useHasAiKey()
  const request = useAiRequest<T>(url)
  const [isNoKey, setIsNoKey] = useState(false)
  const focusLater = useFocusLater(useRef<string | null>(null))
  const cancelId = `${triggerId}-cancel`
  // Without a key the click explains, and nothing is sent
  const state = isNoKey ? NO_KEY : request.state

  useRunFocus(state.status === 'running', triggerId, cancelId)

  return {
    state,
    triggerId,
    cancelId,
    ask: (input) => {
      if (!hasKey) setIsNoKey(true)
      else void request.run(input)
    },
    cancel: request.cancel,
    clear: (focusId = triggerId) => {
      focusLater(focusId)
      request.cancel()
    },
  }
}
