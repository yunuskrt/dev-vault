'use client'

import React from 'react'
import { tagsMessage } from '@/lib/ai-messages'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import type { AiTags } from '@/types/ai'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import TagChipList from '@/components/dashboard/ai-suggestions/TagChipList'

type Props = {
  suggestion: AiSuggestion<AiTags>
  idPrefix: string
  // Adds the tag to the field: the form saves it, or doesn't
  onAccept: (tag: string) => void
  onRetry: () => void
}

const FormTagSuggestions = ({
  suggestion,
  idPrefix,
  onAccept,
  onRetry,
}: Props) => {
  const { state } = suggestion
  const tags = state.status === 'done' ? state.data.tags : []

  return (
    <>
      <AiRequestStatus
        state={state}
        message={tagsMessage(state)}
        isMessageHidden={tags.length > 0}
        cancelId={suggestion.cancelId}
        onCancel={suggestion.cancel}
        onRetry={onRetry}
      />
      {tags.length > 0 && (
        <TagChipList
          tags={tags}
          idPrefix={idPrefix}
          onAccept={onAccept}
          onEmpty={() => suggestion.clear()}
        />
      )}
    </>
  )
}

export default FormTagSuggestions
