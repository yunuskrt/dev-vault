import { parseTags } from '@/lib/item-form'
import { AI_ITEM_TYPES } from '@/types/ai'
import type { AiItemInput, AiItemType } from '@/types/ai'
import type { ItemFormValues } from '@/types/item-form'
import type { Item, ItemTypeId } from '@/types/vault'

const isAiItemType = (type: ItemTypeId): type is AiItemType =>
  (AI_ITEM_TYPES as readonly string[]).includes(type)

// What the AI routes read: null for a link, an image or a file
export const aiInputFromItem = (item: Item): AiItemInput | null => {
  if (item.type === 'url' || item.type === 'image' || item.type === 'file') {
    return null
  }

  return {
    type: item.type,
    title: item.title,
    description: item.description ?? '',
    content: item.content,
    language: 'language' in item ? item.language : '',
    tags: item.tags,
  }
}

// A title alone has no code to explain
export const canExplain = ({ type, content }: AiItemInput): boolean =>
  (type === 'snippet' || type === 'command') && content.trim() !== ''

export const canOptimize = ({ type, content }: AiItemInput): boolean =>
  type === 'prompt' && content.trim() !== ''

// Saving would change nothing a reader could see
export const isSameText = (first: string, second: string): boolean => {
  const plain = (text: string) => text.replace(/\r\n/g, '\n').trim()
  return plain(first) === plain(second)
}

// The form's text as typed, so a suggestion fits what isn't saved yet
export const aiInputFromForm = (values: ItemFormValues): AiItemInput | null => {
  if (!isAiItemType(values.type)) return null

  return {
    type: values.type,
    title: values.title.trim(),
    description: values.description.trim(),
    content: values.content,
    language:
      values.type === 'snippet' || values.type === 'command'
        ? values.language.trim()
        : '',
    tags: parseTags(values.tags),
  }
}

// Kept in the order the user accepted them, after the item's own
export const mergeTags = (own: string[], accepted: string[]): string[] => {
  const seen = new Set(own.map((tag) => tag.toLowerCase()))
  const added = accepted.filter((tag) => {
    const key = tag.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return [...own, ...added]
}

// Onto the Tags field's text, unless a spelling of it is there already
export const addTagToText = (text: string, tag: string): string => {
  const key = tag.toLowerCase()
  if (parseTags(text).some((entry) => entry.toLowerCase() === key)) return text

  const kept = text.replace(/[\s,]+$/, '')
  return kept ? `${kept}, ${tag}` : tag
}

// FNV-1a: short enough for a React key, and changes with any character
const hashText = (text: string): string => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

// Suggestions are made from this text, so only it makes them stale
export const aiTextKey = (item: Item): string => {
  const input = aiInputFromItem(item)
  if (!input) return item.id

  const { type, title, content, language } = input
  return `${item.id}:${hashText(JSON.stringify([type, title, content, language]))}`
}
