import { z } from 'zod'

import type { Collection, Item } from '@/types/vault'

// Keep in step with `src/types/vault.ts`: the same shape as types

// The file says `collections`, the code says `collectionIds`
const itemBase = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  collections: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  favorite: z.boolean().default(false),
  pinned: z.boolean().default(false),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export const itemFrontmatterSchema = z.discriminatedUnion('type', [
  itemBase.extend({
    type: z.enum(['snippet', 'command']),
    language: z.string().min(1),
  }),
  itemBase.extend({ type: z.enum(['prompt', 'note']) }),
  itemBase.extend({ type: z.literal('url'), url: z.url() }),
  itemBase.extend({ type: z.literal('image'), fileName: z.string().min(1) }),
  itemBase.extend({
    type: z.literal('file'),
    fileName: z.string().min(1),
    language: z.string().min(1).optional(),
  }),
])

export type ItemFrontmatter = z.infer<typeof itemFrontmatterSchema>

export const collectionFrontmatterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
})

export type CollectionFrontmatter = z.infer<typeof collectionFrontmatterSchema>

export const vaultConfigSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string().min(1),
  autoCommit: z.boolean(),
  defaultBranch: z.string().min(1),
})

export const toItem = (frontmatter: ItemFrontmatter, body: string): Item => {
  const { collections, ...rest } = frontmatter
  const base = { ...rest, collectionIds: collections }

  switch (base.type) {
    case 'snippet':
    case 'command':
    case 'prompt':
    case 'note':
      return { ...base, content: body }
    case 'url':
    case 'image':
      return base
    case 'file':
      // A binary file has no text body; only text-based ones carry content.
      return body ? { ...base, content: body } : base
  }
}

export const toCollection = (
  frontmatter: CollectionFrontmatter,
  body: string,
  updatedAt: string,
): Collection => ({
  id: frontmatter.id,
  name: frontmatter.name,
  ...(body ? { description: body } : {}),
  updatedAt,
})

// A fixed key order, so changing one field changes one line in Git
export const toItemFrontmatter = (item: Item): Record<string, unknown> => {
  const payload: Record<string, unknown> = {}

  if (item.type === 'url') payload.url = item.url
  if (item.type === 'image' || item.type === 'file') {
    payload.fileName = item.fileName
  }
  if ('language' in item && item.language) payload.language = item.language

  return {
    id: item.id,
    title: item.title,
    type: item.type,
    // An emptied description removes the key, not `description: ""`
    description: item.description || undefined,
    collections: item.collectionIds.length ? item.collectionIds : undefined,
    tags: item.tags.length ? item.tags : undefined,
    ...payload,
    favorite: item.favorite || undefined,
    pinned: item.pinned || undefined,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

export const toCollectionFrontmatter = (
  collection: Collection,
): Record<string, unknown> => ({
  id: collection.id,
  name: collection.name,
})

export const itemBody = (item: Item): string =>
  'content' in item && item.content ? item.content : ''

// Zod's own list names internals. This says what to fix in the file
export const describeValidationError = (error: z.ZodError): string => {
  const seen = new Set<string>()

  for (const issue of error.issues) {
    const field = issue.path.join('.')
    const label = field ? `\`${field}\`` : 'frontmatter'

    if (issue.code === 'invalid_type' && issue.input === undefined) {
      seen.add(`${label} is missing`)
    } else if (issue.code === 'invalid_union' && !field) {
      // A missing or unknown `type` makes Zod reject the whole object
      seen.add('`type` is missing or is not a known item type')
    } else {
      seen.add(`${label} ${issue.message.toLowerCase()}`)
    }
  }

  return [...seen].join('; ')
}
