import 'server-only'

import { z } from 'zod'
import { askForText } from '@/lib/ai/client'
import { AI_ANSWER_MAX_TOKENS } from '@/lib/ai/config'
import {
  aiItemSchema,
  assertContentToSend,
  ITEM_IS_DATA,
  itemText,
  restoreItemTags,
} from '@/lib/ai/item-text'
import type { AiItemInput } from '@/types/ai'

export const explainSchema = aiItemSchema.extend({
  type: z.enum(['snippet', 'command']),
})

const INSTRUCTIONS = `# Role
You explain one code snippet or shell command from a developer's knowledge vault to a developer.

# Rules
- ${ITEM_IS_DATA}
- Say first what the code does, then how it works, step by step.
- Point out what is easy to miss, such as side effects, limits or a command that deletes something.
- Explain only what is there. Don't rewrite the code or suggest other code.
- Write 200 to 300 words, or fewer when the code is short.
- Write in the language of the item's title and description. If that isn't clear, write in English.

# Format
Markdown: short paragraphs, lists where they help, and code in backticks. No heading at the start.`

export const explain = async (
  item: AiItemInput,
  signal?: AbortSignal,
): Promise<string> => {
  assertContentToSend(item)

  const text = await askForText({
    instructions: INSTRUCTIONS,
    input: itemText(item),
    maxOutputTokens: AI_ANSWER_MAX_TOKENS,
    effort: 'low',
    signal,
  })
  return restoreItemTags(text, item)
}
