import { z } from 'zod'

import { ITEM_LIMITS, LIMIT_MESSAGES } from '@/lib/item-limits'
import { isWebUrl } from '@/lib/safe-url'

// Shared by the Server Actions and the upload route, which both get input

export const ITEM_TYPES = [
  'snippet',
  'prompt',
  'note',
  'command',
  'file',
  'image',
  'url',
] as const

// Limits for readability, not security
const title = z
  .string()
  .trim()
  .min(1, 'A title is required.')
  .max(ITEM_LIMITS.title, LIMIT_MESSAGES.title)

export const descriptionSchema = z
  .string()
  .trim()
  .max(ITEM_LIMITS.description, LIMIT_MESSAGES.description)
  .optional()

const tags = z
  .array(z.string().trim().min(1).max(ITEM_LIMITS.tag, LIMIT_MESSAGES.tag))
  .max(ITEM_LIMITS.tags, LIMIT_MESSAGES.tags)
  .optional()

const collectionIds = z.array(z.string().min(1)).max(100).optional()

// Only here: a link already in a vault must still load from its file
const webUrl = z
  .url('That is not a valid URL.')
  .refine(isWebUrl, 'The address must start with http:// or https://.')

const itemFields = {
  description: descriptionSchema,
  content: z
    .string()
    .max(ITEM_LIMITS.content, LIMIT_MESSAGES.content)
    .optional(),
  language: z
    .string()
    .trim()
    .max(ITEM_LIMITS.language, LIMIT_MESSAGES.language)
    .optional(),
  url: webUrl.optional(),
  fileName: z.string().trim().max(255).optional(),
  collectionIds,
  tags,
  favorite: z.boolean().optional(),
  pinned: z.boolean().optional(),
}

export const createItemSchema = z.object({
  type: z.enum(ITEM_TYPES),
  title,
  ...itemFields,
})

export const updateItemSchema = z.object({
  id: z.string().min(1),
  // A hash from the page. Left out, the save replaces what is on disk
  revision: z.string().min(1).max(100).optional(),
  // No `type`: changing it would move the file and need other fields
  title: title.optional(),
  ...itemFields,
})

// The rest of an upload is the file itself
export const uploadSchema = z.object({
  title,
  description: descriptionSchema,
  tags,
  collectionIds,
})

export const firstIssue = (error: z.ZodError): string =>
  error.issues[0]?.message ?? 'That input is not valid.'
