// No imports at all: client components use this file

// Equal dates are common: collections that share an item share its date
export const byUpdatedAtDesc = <T extends { updatedAt: string; id: string }>(
  a: T,
  b: T,
) =>
  new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime() ||
  a.id.localeCompare(b.id, 'en')

// A fixed language, so the order is the same on every computer
export const byTextAsc = (a: string, b: string) =>
  a.localeCompare(b, 'en', { sensitivity: 'base' })
