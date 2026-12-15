'use client'

import React from 'react'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { isSameText } from '@/lib/ai-item'
import { optimizeMessage } from '@/lib/ai-messages'
import type { AiItemInput, AiOptimizedPrompt } from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import PromptComparison from '@/components/dashboard/item-drawer/ai-suggestions/PromptComparison'

type Props = {
  item: DashboardItem
  input: AiItemInput
  optimize: AiSuggestion<AiOptimizedPrompt>
  onSaved: () => void
}

const PromptOptimization = ({ item, input, optimize, onSaved }: Props) => {
  const { state } = optimize
  const optimized =
    state.status === 'done' && !isSameText(state.data.prompt, input.content)
      ? state.data.prompt
      : null

  return (
    <>
      <AiRequestStatus
        state={state}
        message={optimizeMessage(state, input.content)}
        isMessageHidden={optimized !== null}
        cancelId={optimize.cancelId}
        onCancel={optimize.cancel}
        onRetry={() => optimize.ask(input)}
      />
      {optimized !== null && (
        <PromptComparison
          item={item}
          original={input.content}
          optimized={optimized}
          onKeep={() => optimize.clear()}
          onSaved={onSaved}
        />
      )}
    </>
  )
}

export default PromptOptimization
