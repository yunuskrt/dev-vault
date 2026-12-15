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

export type AiSuggestion<T, Body = AiItemInput> = {
  state: AiRequestState<T>
  triggerId: string
  cancelId: string
  // False without a key, and then the status says how to add one
  checkKey: () => boolean
  ask: (body: Body) => void
  cancel: () => void
  // Its part is gone, so the focus moves: to the trigger unless told
  clear: (focusId?: string) => void
}

// One kind of suggestion, its trigger button and its Cancel
export const useAiSuggestion = <T, Body = AiItemInput>(
  url: string,
  triggerId: string,
): AiSuggestion<T, Body> => {
  const hasKey = useHasAiKey()
  const request = useAiRequest<T>(url)
  const [isNoKey, setIsNoKey] = useState(false)
  const focusLater = useFocusLater(useRef<string | null>(null))
  const cancelId = `${triggerId}-cancel`
  // Without a key the click explains, and nothing is sent
  const state = isNoKey ? NO_KEY : request.state

  useRunFocus(state.status === 'running', triggerId, cancelId)

  const checkKey = () => {
    if (!hasKey) setIsNoKey(true)
    return hasKey
  }

  return {
    state,
    triggerId,
    cancelId,
    checkKey,
    ask: (body) => {
      if (checkKey()) void request.run(body)
    },
    cancel: request.cancel,
    clear: (focusId = triggerId) => {
      focusLater(focusId)
      request.cancel()
    },
  }
}
