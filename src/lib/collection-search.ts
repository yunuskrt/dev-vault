import type { CollectionOption } from '@/types/dashboard'

// No vault imports: the pop-up in the browser uses this file

// `İ` and `I` both find `i`, and accents don't count: `gor` finds `Görev`
export const foldForSearch = (text: string): string =>
  text
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .trim()

export const searchCollections = (
  options: readonly CollectionOption[],
  query: string,
): CollectionOption[] => {
  const folded = foldForSearch(query)
  if (!folded) return [...options]

  return options.filter((option) => foldForSearch(option.name).includes(folded))
}

export const sortCollectionOptions = (
  options: readonly CollectionOption[],
): CollectionOption[] =>
  [...options].sort((a, b) =>
    a.name.localeCompare(b.name, 'tr', { sensitivity: 'base' }),
  )
