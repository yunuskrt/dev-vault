import { describe, expect, it } from 'vitest'
import { aiInputFromItem, aiTextKey, mergeTags } from '@/lib/ai-item'
import type { Item } from '@/types/vault'

const base = {
  id: 'a1',
  title: 'Debounce',
  collectionIds: [],
  tags: ['react'],
  favorite: false,
  pinned: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

describe('aiInputFromItem', () => {
  it('sends a snippet with its language', () => {
    const item: Item = {
      ...base,
      type: 'snippet',
      description: 'Waits',
      content: 'const x = 1',
      language: 'ts',
    }

    expect(aiInputFromItem(item)).toEqual({
      type: 'snippet',
      title: 'Debounce',
      description: 'Waits',
      content: 'const x = 1',
      language: 'ts',
      tags: ['react'],
    })
  })

  it('sends a note with no description or language as empty', () => {
    const item: Item = { ...base, type: 'note', content: 'Text' }

    expect(aiInputFromItem(item)).toMatchObject({
      type: 'note',
      description: '',
      language: '',
    })
  })

  it('sends nothing for a link, an image or a file', () => {
    const items: Item[] = [
      { ...base, type: 'url', url: 'https://example.com' },
      { ...base, type: 'image', fileName: 'a.png' },
      { ...base, type: 'file', fileName: 'a.txt', content: 'text' },
    ]

    for (const item of items) expect(aiInputFromItem(item)).toBeNull()
  })
})

describe('mergeTags', () => {
  it('adds accepted tags after the own ones, in order', () => {
    expect(mergeTags(['react'], ['hooks', 'testing'])).toEqual([
      'react',
      'hooks',
      'testing',
    ])
  })

  it('drops a tag the item has, or one accepted twice, whatever the case', () => {
    expect(mergeTags(['React'], ['react', 'hooks', 'Hooks'])).toEqual([
      'React',
      'hooks',
    ])
  })
})

describe('aiTextKey', () => {
  const snippet: Item = {
    ...base,
    type: 'snippet',
    description: 'Waits',
    content: 'const x = 1',
    language: 'ts',
  }

  it('stays the same when tags, description or flags change', () => {
    const saved: Item = {
      ...snippet,
      tags: ['react', 'hooks'],
      description: 'A new summary',
      pinned: true,
      updatedAt: '2026-12-15T00:00:00Z',
    }

    expect(aiTextKey(saved)).toBe(aiTextKey(snippet))
  })

  it('changes with the title, content, language or item', () => {
    const key = aiTextKey(snippet)

    expect(aiTextKey({ ...snippet, title: 'Throttle' })).not.toBe(key)
    expect(aiTextKey({ ...snippet, content: 'const x = 2' })).not.toBe(key)
    expect(aiTextKey({ ...snippet, language: 'js' })).not.toBe(key)
    expect(aiTextKey({ ...snippet, id: 'b2' })).not.toBe(key)
  })

  it('is the id for an item with no AI part', () => {
    expect(aiTextKey({ ...base, type: 'image', fileName: 'a.png' })).toBe('a1')
  })
})
