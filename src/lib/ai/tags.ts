import 'server-only'

import { z } from 'zod'
import { askForJson } from '@/lib/ai/client'
import {
  assertSomethingToSend,
  ITEM_IS_DATA,
  itemText,
} from '@/lib/ai/item-text'
import { ITEM_LIMITS } from '@/lib/item-limits'
import type { AiItemInput } from '@/types/ai'

export const MAX_SUGGESTED_TAGS = 5
export const VAULT_TAGS_SENT = 200

const INSTRUCTIONS = `# Role
You suggest tags for one item in a developer's knowledge vault.

# Rules
- ${ITEM_IS_DATA}
- Suggest 3 to 5 tags that would help find this item again.
- Prefer tags from the vault's own list when one fits, spelled as there.
- Never suggest a tag the item already has.
- Tags are short, such as a language, a library or a topic: lower case, unless taken from the vault's list.

# Format
Only the list of tags.`

const answerSchema = z.object({ tags: z.array(z.string()) })

// The model's list is never trusted: typed-tag rules, and a few more
export const cleanTags = (
  suggested: string[],
  own: string[],
  vaultTags: string[] = [],
): string[] => {
  const taken = new Set(own.map((tag) => tag.toLowerCase()))
  // The vault's spelling wins, so `TypeScript` never gets a `typescript`
  const spelling = new Map(vaultTags.map((tag) => [tag.toLowerCase(), tag]))
  const tags: string[] = []

  for (const raw of suggested) {
    const key = raw.trim().replace(/^#+/, '').trim().toLowerCase()
    // A comma would split the tag in two in the form's field
    if (!key || key.includes(',') || key.length > ITEM_LIMITS.tag) continue
    if (taken.has(key)) continue

    taken.add(key)
    tags.push(spelling.get(key) ?? key)
  }

  return tags.slice(0, MAX_SUGGESTED_TAGS)
}

const listOrNone = (tags: string[]): string =>
  tags.length > 0 ? tags.join(', ') : '(none)'

export const suggestTags = async (
  item: AiItemInput,
  vaultTags: string[],
  signal?: AbortSignal,
): Promise<string[]> => {
  assertSomethingToSend(item)

  const { tags } = await askForJson({
    instructions: INSTRUCTIONS,
    input: [
      itemText(item),
      `Tags the item has: ${listOrNone(item.tags)}`,
      `The vault's tags, most used first: ${listOrNone(vaultTags)}`,
    ].join('\n\n'),
    maxOutputTokens: 200,
    effort: 'none',
    schema: answerSchema,
    name: 'item_tags',
    signal,
  })

  return cleanTags(tags, item.tags, vaultTags)
}
