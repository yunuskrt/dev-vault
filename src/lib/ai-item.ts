import type { AiItemInput } from '@/types/ai'
import type { Item } from '@/types/vault'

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
