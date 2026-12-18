import 'server-only'

import MiniSearch, { type SearchResult as Match } from 'minisearch'

import {
  MAX_QUERY_LENGTH,
  MAX_RESULTS,
  MIN_QUERY_LENGTH,
} from '@/lib/search/limits'
import {
  foldWord,
  highlightsIn,
  snippetFor,
  splitWords,
} from '@/lib/search/text'
import { loadVault } from '@/lib/vault'
import { revisionOf } from '@/lib/vault/revision'
import type { SearchResult } from '@/types/search'
import type { Item, ItemTypeId } from '@/types/vault'

const FIELDS = [
  'title',
  'tags',
  'type',
  'description',
  'content',
  'url',
  'fileName',
] as const

type SearchDocument = Record<(typeof FIELDS)[number], string> & { id: string }

type SearchIndex = {
  key: string
  search: MiniSearch<SearchDocument>
  items: ReadonlyMap<string, Item>
}

// One index for the whole server, built again only when an item changed
let current: SearchIndex | undefined

const toDocument = (item: Item): SearchDocument => ({
  id: item.id,
  title: item.title,
  tags: item.tags.join(' '),
  type: item.type,
  description: item.description ?? '',
  content: 'content' in item ? (item.content ?? '') : '',
  url: item.type === 'url' ? item.url : '',
  fileName: 'fileName' in item ? item.fileName : '',
})

const createIndex = (): MiniSearch<SearchDocument> =>
  new MiniSearch<SearchDocument>({
    fields: [...FIELDS],
    tokenize: splitWords,
    processTerm: foldWord,
    searchOptions: {
      boost: { title: 3, tags: 2 },
      combineWith: 'AND',
      prefix: true,
      // A typo in a short word would match too much
      fuzzy: (term) => (term.length >= 5 ? 0.2 : false),
    },
  })

// Any edit, new file or deleted file gives a new key
const keyOf = (revisions: ReadonlyMap<string, string>): string =>
  revisionOf(
    [...revisions]
      .map(([id, revision]) => `${id}:${revision}`)
      .sort()
      .join('\n'),
  )

const loadIndex = async (): Promise<SearchIndex> => {
  const { items, itemRevisions } = await loadVault()
  const key = keyOf(itemRevisions)

  if (current?.key === key) return current

  const search = createIndex()
  search.addAll(items.map(toDocument))
  current = { key, search, items: new Map(items.map((i) => [i.id, i])) }

  return current
}

const snippetOf = (item: Item, match: Match, terms: ReadonlySet<string>) => {
  const fields = new Set(Object.values(match.match).flat())
  const content = 'content' in item ? item.content : undefined

  return (
    (fields.has('content') && content && snippetFor(content, terms)) ||
    (fields.has('description') &&
      item.description &&
      snippetFor(item.description, terms)) ||
    undefined
  )
}

const toResult = (item: Item, match: Match): SearchResult => {
  const terms = new Set(match.terms)
  const snippet = snippetOf(item, match, terms)

  return {
    id: item.id,
    type: item.type,
    title: item.title,
    ...(snippet && { snippet: snippet.snippet }),
    highlights: {
      title: highlightsIn(item.title, terms),
      snippet: snippet?.highlights ?? [],
    },
  }
}

export type ItemMatch = { item: Item; result: SearchResult }

// Filtered before the cut, so a type still gets its full 20
export const matchItems = async (
  query: string,
  type?: ItemTypeId,
): Promise<ItemMatch[]> => {
  const text = query.slice(0, MAX_QUERY_LENGTH).trim()
  if (text.length < MIN_QUERY_LENGTH) return []

  const { search, items } = await loadIndex()
  const filter = type
    ? (match: Match) => items.get(match.id)?.type === type
    : undefined

  return search
    .search(text, { filter })
    .slice(0, MAX_RESULTS)
    .flatMap((match) => {
      const item = items.get(match.id)
      return item ? [{ item, result: toResult(item, match) }] : []
    })
}

export const searchItems = async (query: string): Promise<SearchResult[]> =>
  (await matchItems(query)).map(({ result }) => result)
