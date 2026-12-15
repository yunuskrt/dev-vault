import { MIN_QUERY_LENGTH } from '@/lib/search/limits'
import type { ItemSearchState } from '@/types/search'

type PaletteMessages = {
  // In the Items group, beside the groups that still work
  items?: string
  // In place of every group
  empty?: string
}

export const paletteMessages = (
  state: ItemSearchState,
  query: string,
  hasRows: boolean,
): PaletteMessages => {
  const text = query.trim()

  if (state.status === 'slow') return { items: 'Searching…' }
  if (state.status === 'error') return { items: state.message }
  if (hasRows) return {}

  // The items were not searched, so "nothing matches" could be wrong
  if (state.status === 'idle') {
    return {
      empty: `Type at least ${MIN_QUERY_LENGTH} characters to search items`,
    }
  }
  if (state.status === 'waiting') return {}

  // The answer still belongs to what was typed before
  return {
    empty: state.query === text ? `Nothing matches "${text}"` : 'Searching…',
  }
}
