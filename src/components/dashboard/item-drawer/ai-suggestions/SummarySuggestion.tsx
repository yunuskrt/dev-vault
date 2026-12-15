'use client'

import React from 'react'
import { useSuggestionSave } from '@/hooks/useSuggestionSave'
import type { DashboardItem } from '@/types/dashboard'
import SummaryChoice from '@/components/dashboard/ai-suggestions/SummaryChoice'

type Props = {
  item: DashboardItem
  summary: string
  onDismiss: () => void
  onSaved: () => void
}

const SummarySuggestion = ({ item, summary, onDismiss, onSaved }: Props) => {
  const { isSaving, error, save } = useSuggestionSave(item)

  return (
    <SummaryChoice
      summary={summary}
      current={item.description ?? ''}
      isSaving={isSaving}
      error={error}
      onUse={() => save({ description: summary }, onSaved)}
      onDismiss={onDismiss}
    />
  )
}

export default SummarySuggestion
