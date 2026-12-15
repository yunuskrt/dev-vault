import { describe, expect, it } from 'vitest'
import {
  addTagToText,
  aiInputFromForm,
  aiInputFromItem,
  aiTextKey,
  canExplain,
  canOptimize,
  isSameText,
  mergeTags,
} from '@/lib/ai-item'
import { emptyItemForm } from '@/lib/item-form'
import { AI_ITEM_TYPES } from '@/types/ai'
import type { AiItemInput } from '@/types/ai'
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

const input: AiItemInput = {
  type: 'snippet',
  title: 'Debounce',
  description: '',
  content: 'const x = 1',
  language: '',
  tags: [],
}

describe('canExplain', () => {
  it('takes snippets and commands, not prompts or notes', () => {
    const taken = AI_ITEM_TYPES.filter((type) => canExplain({ ...input, type }))

    expect(taken).toEqual(['snippet', 'command'])
  })

  it('needs content, as a title alone has no code', () => {
    expect(canExplain({ ...input, content: ' \n' })).toBe(false)
  })
})

describe('canOptimize', () => {
  it('takes prompts only, and only with content', () => {
    const taken = AI_ITEM_TYPES.filter((type) =>
      canOptimize({ ...input, type }),
    )

    expect(taken).toEqual(['prompt'])
    expect(canOptimize({ ...input, type: 'prompt', content: ' \n' })).toBe(
      false,
    )
  })
})

describe('isSameText', () => {
  it('looks past line ends and the space around the text', () => {
    expect(isSameText('Rate it.\n\nNow.', '\nRate it.\r\n\r\nNow.\n')).toBe(
      true,
    )
  })

  it('sees a change inside the text, even of one space', () => {
    expect(isSameText('Rate it.', 'Rate  it.')).toBe(false)
    expect(isSameText('Rate it.', 'rate it.')).toBe(false)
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

describe('aiInputFromForm', () => {
  it('sends the text as typed, trimmed, with the tags as a list', () => {
    const values = {
      ...emptyItemForm('snippet'),
      title: '  Debounce ',
      description: ' Waits ',
      language: ' ts ',
      content: '  const x = 1\n',
      tags: 'react, #Hooks, react',
    }

    expect(aiInputFromForm(values)).toEqual({
      type: 'snippet',
      title: 'Debounce',
      description: 'Waits',
      content: '  const x = 1\n',
      language: 'ts',
      tags: ['react', 'Hooks'],
    })
  })

  it('sends no language for a note', () => {
    const values = { ...emptyItemForm('note'), language: 'ts' }

    expect(aiInputFromForm(values)?.language).toBe('')
  })

  it('sends nothing for a link, an image or a file', () => {
    for (const type of ['url', 'image', 'file'] as const) {
      expect(aiInputFromForm(emptyItemForm(type))).toBeNull()
    }
  })
})

describe('addTagToText', () => {
  it('adds a tag after a comma', () => {
    expect(addTagToText('react, hooks', 'testing')).toBe(
      'react, hooks, testing',
    )
  })

  it('fills an empty field, and tidies a trailing comma', () => {
    expect(addTagToText('', 'react')).toBe('react')
    expect(addTagToText('react, ', 'hooks')).toBe('react, hooks')
  })

  it('leaves the text as it is when the tag is there in any case', () => {
    expect(addTagToText('React, #Hooks', 'hooks')).toBe('React, #Hooks')
  })
})
