'use client'

import React from 'react'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { explainMessage } from '@/lib/ai-messages'
import type { AiExplanation, AiItemInput } from '@/types/ai'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import AiAnswer from '@/components/dashboard/item-drawer/ai-suggestions/AiAnswer'

type Props = {
  explain: AiSuggestion<AiExplanation>
  input: AiItemInput
}

const Explanation = ({ explain, input }: Props) => {
  const { state } = explain

  return (
    <>
      <AiRequestStatus
        state={state}
        message={explainMessage(state)}
        isMessageHidden={state.status === 'done'}
        cancelId={explain.cancelId}
        onCancel={explain.cancel}
        onRetry={() => explain.ask(input)}
      />
      {state.status === 'done' && (
        <AiAnswer
          heading="Explanation"
          name="explanation"
          text={state.data.explanation}
          onClose={() => explain.clear()}
        />
      )}
    </>
  )
}

export default Explanation
