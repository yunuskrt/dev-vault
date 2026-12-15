'use client'

import React, { useState } from 'react'
import type { AskItem } from '@/hooks/useAskItem'
import { askMessage } from '@/lib/ai-messages'
import type { AiItemInput } from '@/types/ai'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import AiAnswer from '@/components/dashboard/item-drawer/ai-suggestions/AiAnswer'
import QuestionForm from '@/components/dashboard/item-drawer/ai-suggestions/QuestionForm'

type Props = {
  ask: AskItem
  input: AiItemInput
}

const AskQuestion = ({ ask, input }: Props) => {
  // Apart from the field, so typing a new one leaves the heading alone
  const [asked, setAsked] = useState('')
  const { state } = ask

  const send = (question: string) => {
    setAsked(question)
    ask.ask({ ...input, question })
  }

  return (
    <>
      {ask.isOpen && (
        <QuestionForm
          fieldId={ask.fieldId}
          sendId={ask.triggerId}
          isRunning={state.status === 'running'}
          onSend={send}
        />
      )}
      <AiRequestStatus
        state={state}
        message={askMessage(state)}
        isMessageHidden={state.status === 'done'}
        cancelId={ask.cancelId}
        onCancel={ask.cancel}
        onRetry={() => send(asked)}
      />
      {state.status === 'done' && (
        <AiAnswer
          heading={asked}
          name="answer"
          text={state.data.answer}
          onClose={() => ask.clear(ask.fieldId)}
        />
      )}
    </>
  )
}

export default AskQuestion
