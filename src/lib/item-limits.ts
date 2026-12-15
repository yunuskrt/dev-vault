// Shared by the actions and the form, so both refuse the same input
export const ITEM_LIMITS = {
  title: 200,
  description: 2_000,
  // Counted as JavaScript counts `length`, in UTF-16 units
  content: 1_000_000,
  language: 50,
  tag: 50,
  tags: 50,
} as const

const atMost = (what: string, limit: number): string =>
  `${what} can be at most ${limit.toLocaleString('en-US')} characters.`

export const LIMIT_MESSAGES = {
  title: atMost('The title', ITEM_LIMITS.title),
  name: atMost('The name', ITEM_LIMITS.title),
  description: atMost('The description', ITEM_LIMITS.description),
  content: 'This is too long to save.',
  language: atMost('The language', ITEM_LIMITS.language),
  tag: atMost('A tag', ITEM_LIMITS.tag),
  tags: `Use at most ${ITEM_LIMITS.tags} tags.`,
} as const
