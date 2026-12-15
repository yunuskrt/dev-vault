import type { ItemTypeId } from '@/types/vault'

// Where a matched word starts and ends, as string offsets
export type TextRange = [start: number, end: number]

export type SearchResult = {
  id: string
  type: ItemTypeId
  title: string
  // The matched line of the content or description, cut to a short part
  snippet?: string
  highlights: {
    title: TextRange[]
    snippet: TextRange[]
  }
}

export type SearchResponse = { results: SearchResult[] } | { error: string }

export type ItemSearchState =
  | { status: 'idle' }
  // Asked, and not slow yet: nothing shows, so a fast answer doesn't flash
  | { status: 'waiting' }
  | { status: 'slow' }
  | { status: 'done'; query: string; results: SearchResult[] }
  | { status: 'error'; message: string }
