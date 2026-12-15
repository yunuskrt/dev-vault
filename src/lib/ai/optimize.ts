import 'server-only'

import { z } from 'zod'
import { askForText } from '@/lib/ai/client'
import { AiError } from '@/lib/ai/errors'
import {
  aiItemSchema,
  assertContentToSend,
  ITEM_IS_DATA,
  itemText,
  restoreItemTags,
} from '@/lib/ai/item-text'
import type { AiItemInput } from '@/types/ai'

// The model writes the whole prompt again, so the answer must fit too
export const OPTIMIZE_LIMIT = 20_000

export const optimizeSchema = aiItemSchema.extend({
  type: z.enum(['prompt']),
})

const INSTRUCTIONS = `# Role
You improve one prompt that a developer keeps in a knowledge vault, so an AI model understands it better.

# Rules
- ${ITEM_IS_DATA} Don't answer the prompt either: rewrite it.
- The prompt is the text after "Content:". The lines before it only tell you what it is for.
- Keep what it asks for, its language and its tone. Never add a new task or leave a requirement out.
- Make it clearer and better ordered, and remove what is repeated or vague.
- Keep every placeholder exactly as written, such as {{name}}, {name}, $ARGUMENTS or [topic].
- Keep every code block, tag, link and file name exactly as written.
- If the prompt is already good, return it unchanged.

# Format
Only the whole rewritten prompt, ready to be saved. No introduction, no comment on what changed, and no code fence around it.`

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/
const LINE_END = /\r?\n/

// Where the fence of the first line closes, or -1
const closingLine = (lines: string[]): number => {
  const outer = FENCE.exec(lines[0])?.[1]
  if (outer === undefined) return -1
  let depth = 0

  return lines.findIndex((line, index) => {
    const [, marks = '', info = ''] = FENCE.exec(line) ?? []
    // A shorter or other kind of fence is only text inside this one
    if (!marks.startsWith(outer)) return false

    // A fence with a language opens a block; a bare one closes it
    depth += index === 0 || info.trim() ? 1 : -1
    return depth === 0
  })
}

// False for two code blocks with text between: the first closes early
const isWrapped = (lines: string[]): boolean =>
  closingLine(lines) === lines.length - 1

// Models like to wrap an answer, and the fence would be saved with it
const withoutFence = (answer: string, original: string): string => {
  const lines = answer.split(LINE_END)
  if (!isWrapped(lines) || isWrapped(original.trim().split(LINE_END))) {
    return answer
  }
  return lines.slice(1, -1).join('\n').trim() || answer
}

export const optimize = async (
  item: AiItemInput,
  signal?: AbortSignal,
): Promise<string> => {
  assertContentToSend(item)
  if (item.content.length > OPTIMIZE_LIMIT) {
    throw new AiError('TOO_LONG', { limit: OPTIMIZE_LIMIT })
  }

  const text = await askForText({
    instructions: INSTRUCTIONS,
    input: itemText(item),
    maxOutputTokens: 16_000,
    effort: 'low',
    signal,
  })

  const prompt = withoutFence(text, item.content)
  return restoreItemTags(prompt, item)
}
