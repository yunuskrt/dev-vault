'use client'

import React from 'react'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { summaryMessage } from '@/lib/ai-messages'
import type { AiItemInput, AiSummary } from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import SummarySuggestion from '@/components/dashboard/item-drawer/ai-suggestions/SummarySuggestion'

type Props = {
  item: DashboardItem
  summary: AiSuggestion<AiSummary>
  input: AiItemInput
}

const Summarize = ({ item, summary, input }: Props) => {
  const { state } = summary

  return (
    <>
      <AiRequestStatus
        suggestion={summary}
        message={summaryMessage(state)}
        isMessageHidden={state.status === 'done'}
        onRetry={() => summary.ask(input)}
      />
      {state.status === 'done' && (
        <SummarySuggestion
          item={item}
          summary={state.data.summary}
          onDismiss={() => summary.clear()}
          onSaved={() => summary.clear()}
        />
      )}
    </>
  )
}

export default Summarize
