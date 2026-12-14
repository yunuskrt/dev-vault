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
