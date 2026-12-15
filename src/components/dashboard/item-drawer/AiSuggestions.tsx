'use client'

import React, { useRef, useState } from 'react'
import { LoaderCircle, Sparkles, Tags } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAiRequest } from '@/hooks/useAiRequest'
import { useFocusLater } from '@/hooks/useFocusLater'
import { useHasAiKey } from '@/hooks/useHasAiKey'
import { useRunFocus } from '@/hooks/useRunFocus'
import { aiInputFromItem } from '@/lib/ai-item'
import { AI_NO_KEY_MESSAGE } from '@/lib/messages'
import { TOUCH_SIZE } from '@/lib/touch'
import type { AiRequestState, AiSummary, AiTags } from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiRequestStatus from '@/components/dashboard/item-drawer/ai-suggestions/AiRequestStatus'
import SummarySuggestion from '@/components/dashboard/item-drawer/ai-suggestions/SummarySuggestion'
import TagSuggestions from '@/components/dashboard/item-drawer/ai-suggestions/TagSuggestions'

type Kind = 'tags' | 'summary'

const NO_KEY: AiRequestState<never> = {
  status: 'failed',
  error: { code: 'NO_KEY', message: AI_NO_KEY_MESSAGE },
}

const tagsMessage = (state: AiRequestState<AiTags>): string => {
  if (state.status === 'running') return 'Suggesting tags…'
  if (state.status === 'failed') return state.error.message
  if (state.status === 'idle') return ''
  const count = state.data.tags.length
  if (count === 0) return 'No new tags to suggest.'
  return `${count} ${count === 1 ? 'tag' : 'tags'} suggested.`
}

const summaryMessage = (state: AiRequestState<AiSummary>): string => {
  if (state.status === 'running') return 'Summarizing…'
  if (state.status === 'failed') return state.error.message
  return state.status === 'done' ? 'Summary suggested.' : ''
}

type Props = {
  item: DashboardItem
  idPrefix: string
}

const AiSuggestions = ({ item, idPrefix }: Props) => {
  const hasKey = useHasAiKey()
  const tagRequest = useAiRequest<AiTags>('/api/ai/tags')
  const summaryRequest = useAiRequest<AiSummary>('/api/ai/summary')
  const [noKey, setNoKey] = useState<Kind[]>([])
  const focusLater = useFocusLater(useRef<string | null>(null))

  const ids = {
    heading: `${idPrefix}-heading`,
    tags: `${idPrefix}-tags`,
    tagsCancel: `${idPrefix}-tags-cancel`,
    summary: `${idPrefix}-summary`,
    summaryCancel: `${idPrefix}-summary-cancel`,
  }

  const tags = noKey.includes('tags') ? NO_KEY : tagRequest.state
  const summary = noKey.includes('summary') ? NO_KEY : summaryRequest.state

  useRunFocus(tags.status === 'running', ids.tags, ids.tagsCancel)
  useRunFocus(summary.status === 'running', ids.summary, ids.summaryCancel)

  const input = aiInputFromItem(item)
  if (!input) return null

  const ask = (kind: Kind) => {
    if (!hasKey) {
      return setNoKey((current) =>
        current.includes(kind) ? current : [...current, kind],
      )
    }
    if (kind === 'tags') void tagRequest.run(input)
    else void summaryRequest.run(input)
  }

  // Back to the button, as the part the focus was in is gone
  const clear = (kind: Kind) => {
    focusLater(kind === 'tags' ? ids.tags : ids.summary)
    if (kind === 'tags') tagRequest.cancel()
    else summaryRequest.cancel()
  }

  return (
    <section aria-labelledby={ids.heading} className="flex flex-col">
      <h3
        id={ids.heading}
        className="mb-2 text-xs font-medium text-muted-foreground uppercase"
      >
        AI
      </h3>
      <div className="flex flex-wrap gap-2">
        <Button
          id={ids.tags}
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={tags.status === 'running'}
          onClick={() => ask('tags')}
        >
          {tags.status === 'running' ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Tags />
          )}
          Suggest tags
        </Button>
        <Button
          id={ids.summary}
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={summary.status === 'running'}
          onClick={() => ask('summary')}
        >
          {summary.status === 'running' ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Sparkles />
          )}
          Summarize
        </Button>
      </div>

      <AiRequestStatus
        state={tags}
        message={tagsMessage(tags)}
        isMessageHidden={tags.status === 'done' && tags.data.tags.length > 0}
        cancelId={ids.tagsCancel}
        onCancel={tagRequest.cancel}
        onRetry={() => ask('tags')}
      />
      {tags.status === 'done' && tags.data.tags.length > 0 && (
        <TagSuggestions
          item={item}
          tags={tags.data.tags}
          idPrefix={idPrefix}
          onEmpty={() => clear('tags')}
          onSaved={() => clear('tags')}
        />
      )}

      <AiRequestStatus
        state={summary}
        message={summaryMessage(summary)}
        isMessageHidden={summary.status === 'done'}
        cancelId={ids.summaryCancel}
        onCancel={summaryRequest.cancel}
        onRetry={() => ask('summary')}
      />
      {summary.status === 'done' && (
        <SummarySuggestion
          item={item}
          summary={summary.data.summary}
          onDismiss={() => clear('summary')}
          onSaved={() => clear('summary')}
        />
      )}
    </section>
  )
}

export default AiSuggestions
