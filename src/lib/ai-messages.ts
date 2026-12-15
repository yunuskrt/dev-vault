import type { AiRequestState, AiSummary, AiTags } from '@/types/ai'

// The line under each AI button, for the drawer and the forms alike

export const tagsMessage = (state: AiRequestState<AiTags>): string => {
  if (state.status === 'running') return 'Suggesting tags…'
  if (state.status === 'failed') return state.error.message
  if (state.status === 'idle') return ''

  const count = state.data.tags.length
  if (count === 0) return 'No new tags to suggest.'
  return `${count} ${count === 1 ? 'tag' : 'tags'} suggested.`
}

export const summaryMessage = (state: AiRequestState<AiSummary>): string => {
  if (state.status === 'running') return 'Summarizing…'
  if (state.status === 'failed') return state.error.message
  return state.status === 'done' ? 'Summary suggested.' : ''
}
