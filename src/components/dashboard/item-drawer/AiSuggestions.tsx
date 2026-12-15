'use client'

import React from 'react'
import { Sparkles, Tags } from 'lucide-react'
import { useAiSuggestion } from '@/hooks/useAiSuggestion'
import { aiInputFromItem } from '@/lib/ai-item'
import { summaryMessage, tagsMessage } from '@/lib/ai-messages'
import type { AiSummary, AiTags } from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiButton from '@/components/dashboard/ai-suggestions/AiButton'
import AiRequestStatus from '@/components/dashboard/ai-suggestions/AiRequestStatus'
import SummarySuggestion from '@/components/dashboard/item-drawer/ai-suggestions/SummarySuggestion'
import TagSuggestions from '@/components/dashboard/item-drawer/ai-suggestions/TagSuggestions'

type Props = {
  item: DashboardItem
  idPrefix: string
}

const AiSuggestions = ({ item, idPrefix }: Props) => {
  const tags = useAiSuggestion<AiTags>('/api/ai/tags', `${idPrefix}-tags`)
  const summary = useAiSuggestion<AiSummary>(
    '/api/ai/summary',
    `${idPrefix}-summary`,
  )
  const headingId = `${idPrefix}-heading`

  const input = aiInputFromItem(item)
  if (!input) return null

  const suggested = tags.state.status === 'done' ? tags.state.data.tags : []

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <h3
          id={headingId}
          className="text-xs font-medium text-muted-foreground uppercase"
        >
          AI
        </h3>
        <div className="flex flex-wrap gap-2">
          <AiButton
            id={tags.triggerId}
            label="Suggest tags"
            icon={<Tags />}
            isRunning={tags.state.status === 'running'}
            onClick={() => tags.ask(input)}
          />
          <AiButton
            id={summary.triggerId}
            label="Summarize"
            icon={<Sparkles />}
            isRunning={summary.state.status === 'running'}
            onClick={() => summary.ask(input)}
          />
        </div>
      </div>

      <AiRequestStatus
        state={tags.state}
        message={tagsMessage(tags.state)}
        isMessageHidden={suggested.length > 0}
        cancelId={tags.cancelId}
        onCancel={tags.cancel}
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

      <AiRequestStatus
        state={summary.state}
        message={summaryMessage(summary.state)}
        isMessageHidden={summary.state.status === 'done'}
        cancelId={summary.cancelId}
        onCancel={summary.cancel}
        onRetry={() => summary.ask(input)}
      />
      {summary.state.status === 'done' && (
        <SummarySuggestion
          item={item}
          summary={summary.state.data.summary}
          onDismiss={() => summary.clear()}
          onSaved={() => summary.clear()}
        />
      )}
    </section>
  )
}

export default AiSuggestions
