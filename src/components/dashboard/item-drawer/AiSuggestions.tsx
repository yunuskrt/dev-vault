'use client'

import React from 'react'
import {
  BookOpen,
  MessageCircleQuestion,
  Sparkles,
  Tags,
  WandSparkles,
} from 'lucide-react'
import { useAiSuggestion } from '@/hooks/useAiSuggestion'
import { useAskItem } from '@/hooks/useAskItem'
import { aiInputFromItem, canExplain, canOptimize } from '@/lib/ai-item'
import type {
  AiExplanation,
  AiOptimizedPrompt,
  AiSummary,
  AiTags,
} from '@/types/ai'
import type { DashboardItem } from '@/types/dashboard'
import AiButton from '@/components/dashboard/ai-suggestions/AiButton'
import AskQuestion from '@/components/dashboard/item-drawer/ai-suggestions/AskQuestion'
import Explanation from '@/components/dashboard/item-drawer/ai-suggestions/Explanation'
import PromptOptimization from '@/components/dashboard/item-drawer/ai-suggestions/PromptOptimization'
import Summarize from '@/components/dashboard/item-drawer/ai-suggestions/Summarize'
import SuggestTags from '@/components/dashboard/item-drawer/ai-suggestions/SuggestTags'

type Props = {
  item: DashboardItem
  idPrefix: string
  // New text replaces this whole section, so its parent moves the focus
  onContentSaved: (focusId: string) => void
}

const AiSuggestions = ({ item, idPrefix, onContentSaved }: Props) => {
  const tags = useAiSuggestion<AiTags>('/api/ai/tags', `${idPrefix}-tags`)
  const summary = useAiSuggestion<AiSummary>(
    '/api/ai/summary',
    `${idPrefix}-summary`,
  )
  const explain = useAiSuggestion<AiExplanation>(
    '/api/ai/explain',
    `${idPrefix}-explain`,
  )
  const optimize = useAiSuggestion<AiOptimizedPrompt>(
    '/api/ai/optimize',
    `${idPrefix}-optimize`,
  )
  const ask = useAskItem(`${idPrefix}-ask`)
  const headingId = `${idPrefix}-heading`

  const input = aiInputFromItem(item)
  if (!input) return null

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
          {canExplain(input) && (
            <AiButton
              id={explain.triggerId}
              label="Explain"
              icon={<BookOpen />}
              isRunning={explain.state.status === 'running'}
              onClick={() => explain.ask(input)}
            />
          )}
          {canOptimize(input) && (
            <AiButton
              id={optimize.triggerId}
              label="Optimize"
              icon={<WandSparkles />}
              isRunning={optimize.state.status === 'running'}
              onClick={() => optimize.ask(input)}
            />
          )}
          <AiButton
            id={`${idPrefix}-ask`}
            label="Ask AI"
            icon={<MessageCircleQuestion />}
            isRunning={ask.state.status === 'running'}
            onClick={ask.open}
          />
        </div>
      </div>

      <SuggestTags item={item} idPrefix={idPrefix} tags={tags} input={input} />
      <Summarize item={item} summary={summary} input={input} />

      <Explanation explain={explain} input={input} />
      <PromptOptimization
        item={item}
        input={input}
        optimize={optimize}
        onSaved={() => onContentSaved(optimize.triggerId)}
      />
      <AskQuestion ask={ask} input={input} />
    </section>
  )
}

export default AiSuggestions
