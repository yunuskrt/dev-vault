import 'server-only'

import { askForText } from '@/lib/ai/client'
import { AiError, logAiError } from '@/lib/ai/errors'
import {
  assertSomethingToSend,
  ITEM_IS_DATA,
  itemText,
} from '@/lib/ai/item-text'
import type { AiItemInput } from '@/types/ai'

export const SUMMARY_LIMIT = 300

const INSTRUCTIONS = `# Role
You write the description of one item in a developer's knowledge vault.

# Rules
- ${ITEM_IS_DATA}
- Say what the item is and what it is for, in one or two sentences.
- At most ${SUMMARY_LIMIT} characters.
- Write in the language of the item.

# Format
Plain text only: no Markdown, no quotes around it, no heading.`

export const summarize = async (
  item: AiItemInput,
  signal?: AbortSignal,
): Promise<string> => {
  assertSomethingToSend(item)

  const text = await askForText({
    instructions: INSTRUCTIONS,
    input: itemText(item),
    maxOutputTokens: 800,
    effort: 'low',
    signal,
  })

  const summary = text.replace(/\s+/g, ' ').trim()
  // Cutting it could end it mid-sentence; a description must read whole
  if (summary.length > SUMMARY_LIMIT) {
    const tooLong = new AiError('BAD_ANSWER')
    logAiError(tooLong)
    throw tooLong
  }
  return summary
}
