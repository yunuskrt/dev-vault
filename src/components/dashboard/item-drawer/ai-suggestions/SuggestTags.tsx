'use client'

import React from 'react'
import type { AiSuggestion } from '@/hooks/useAiSuggestion'
import { tagsMessage } from '@/lib/ai-messages'
import type { AiItemInput, AiTags } from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import TagSuggestions from '@/components/dashboard/item-drawer/ai-suggestions/TagSuggestions'

type Props = {
  item: DashboardItem
  idPrefix: string
  tags: AiSuggestion<AiTags>
  input: AiItemInput
}

const SuggestTags = ({ item, idPrefix, tags, input }: Props) => {
  const suggested = tags.state.status === 'done' ? tags.state.data.tags : []

  return (
    <>
      <AiRequestStatus
        suggestion={tags}
        message={tagsMessage(tags.state)}
        isMessageHidden={suggested.length > 0}
        onRetry={() => tags.ask(input)}
      />
      {suggested.length > 0 && (
        <TagSuggestions
          item={item}
          tags={suggested}
          idPrefix={idPrefix}
          onEmpty={() => tags.clear()}
          onSaved={() => tags.clear()}
        />
      )}
    </>
  )
}

export default SuggestTags
