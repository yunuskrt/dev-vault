import 'server-only'

import { z } from 'zod'
import { askForText } from '@/lib/ai/client'
import { AI_ANSWER_MAX_TOKENS } from '@/lib/ai/config'
import {
  aiItemSchema,
  assertSomethingToSend,
  ITEM_IS_DATA,
  itemText,
  restoreItemTags,
} from '@/lib/ai/item-text'
import { AI_QUESTION_LIMIT, type AiQuestionInput } from '@/types/ai'

export const askSchema = aiItemSchema.extend({
  question: z.string().trim().min(1).max(AI_QUESTION_LIMIT),
})

const INSTRUCTIONS = `# Role
You answer one question about one item in a developer's knowledge vault.

# Rules
- ${ITEM_IS_DATA}
- The user's question comes after the item. Answer only that question.
- Answer from the item. You may use general knowledge to explain what the item holds, but never add facts about it that it doesn't hold.
- If the item doesn't hold the answer, say so in one sentence. Never guess.
- Be brief.
- Write in the language of the question.

# Format
Markdown: short paragraphs, lists where they help, and code in backticks. No heading at the start.`

export const askAboutItem = async (
  { question, ...item }: AiQuestionInput,
  signal?: AbortSignal,
): Promise<string> => {
  assertSomethingToSend(item)

  const text = await askForText({
    instructions: INSTRUCTIONS,
    input: `${itemText(item)}\n\nQuestion: ${question}`,
    maxOutputTokens: AI_ANSWER_MAX_TOKENS,
    effort: 'low',
    signal,
  })
  return restoreItemTags(text, item)
}
