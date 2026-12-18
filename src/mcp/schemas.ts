import 'server-only'

import { z } from 'zod'

import { ITEM_TYPES } from '@/lib/item-input'
import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH } from '@/lib/search/limits'
import type { Collection, Item } from '@/types/vault'

// Images and files need an upload, which a tool call can't carry
export const CREATABLE_TYPES = [
  'snippet',
  'prompt',
  'note',
  'command',
  'url',
] as const

export const idSchema = z.string().min(1).max(200).describe('The item id')

export const revisionSchema = z
  .string()
  .min(1)
  .max(100)
  .describe('The revision that get_item returned for this item')

export const queryInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(MIN_QUERY_LENGTH)
    .max(MAX_QUERY_LENGTH)
    .describe('Words to find'),
  type: z.enum(ITEM_TYPES).optional().describe('Only items of this type'),
})

export const itemOutputSchema = z.object({
  id: z.string(),
  type: z.enum(ITEM_TYPES),
  title: z.string(),
  description: z.string().optional(),
  tags: z.array(z.string()),
  collectionIds: z.array(z.string()),
  favorite: z.boolean(),
  pinned: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  content: z.string().optional(),
  language: z.string().optional(),
  url: z.string().optional(),
  fileName: z.string().optional(),
})

type ItemOutput = z.infer<typeof itemOutputSchema>

export const collectionOutputSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
})

// Never an asset's bytes, and not a text file's content either
export const toItemOutput = (item: Item): ItemOutput => {
  const { type } = item
  const base = {
    id: item.id,
    type,
    title: item.title,
    ...(item.description && { description: item.description }),
    tags: item.tags,
    collectionIds: item.collectionIds,
    favorite: item.favorite,
    pinned: item.pinned,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }

  switch (item.type) {
    case 'snippet':
    case 'command':
      return { ...base, content: item.content, language: item.language }
    case 'prompt':
    case 'note':
      return { ...base, content: item.content }
    case 'url':
      return { ...base, url: item.url }
    case 'image':
    case 'file':
      return { ...base, fileName: item.fileName }
  }
}

export const toCollectionOutput = ({
  id,
  name,
  description,
}: Collection): z.infer<typeof collectionOutputSchema> => ({
  id,
  name,
  ...(description && { description }),
})
