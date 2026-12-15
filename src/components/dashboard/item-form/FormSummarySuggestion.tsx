'use client'

import React from 'react'
import { summaryMessage } from '@/lib/ai-messages'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import type { AiSummary } from '@/types/ai'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import SummaryChoice from '@/components/dashboard/ai-suggestions/SummaryChoice'

type Props = {
  suggestion: AiSuggestion<AiSummary>
  current: string
  // The Description field, which gets the focus once it is filled
  fieldId: string
  onUse: (summary: string) => void
  onRetry: () => void
}

const FormSummarySuggestion = ({
  suggestion,
  current,
  fieldId,
  onUse,
  onRetry,
}: Props) => {
  const { state } = suggestion

  return (
    <>
      <AiRequestStatus
        state={state}
        message={summaryMessage(state)}
        isMessageHidden={state.status === 'done'}
        cancelId={suggestion.cancelId}
        onCancel={suggestion.cancel}
        onRetry={onRetry}
      />
      {state.status === 'done' && (
        <SummaryChoice
          summary={state.data.summary}
          current={current}
          isCurrentShown={false}
          onUse={() => {
            onUse(state.data.summary)
            suggestion.clear(fieldId)
          }}
          onDismiss={() => suggestion.clear()}
        />
      )}
    </>
  )
}

export default FormSummarySuggestion
