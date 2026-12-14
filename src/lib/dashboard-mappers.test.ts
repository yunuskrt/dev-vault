import { describe, expect, it } from 'vitest'

import {
  toDashboardCollection,
  toDashboardItem,
  type ItemAsset,
} from '@/lib/dashboard-mappers'
import type { Collection, Item } from '@/types/vault'

const NOW = Date.parse('2026-08-07T12:00:00Z')
const FILES = { path: 'notes/x.md', revision: 'abc123' }

const base = {
  collectionIds: [],
  tags: [],
  favorite: false,
  pinned: false,
  createdAt: '2026-08-01T12:00:00Z',
  updatedAt: '2026-08-05T12:00:00Z',
}

const collectionsById = new Map<string, Collection>([
  [
    'react-patterns',
    { id: 'react-patterns', name: 'React Patterns', updatedAt: base.updatedAt },
  ],
  [
    'ai-prompts',
    { id: 'ai-prompts', name: 'AI Prompts', updatedAt: base.updatedAt },
  ],
])

describe('toDashboardItem', () => {
  it('resolves each collection id to its id and name, in the order the item lists them', () => {
    const item: Item = {
      ...base,
      id: 'x',
      title: 'X',
      type: 'note',
      content: 'body',
      collectionIds: ['ai-prompts', 'react-patterns'],
    }

    expect(
      toDashboardItem(item, NOW, collectionsById, FILES).collections,
    ).toEqual([
      { id: 'ai-prompts', name: 'AI Prompts' },
      { id: 'react-patterns', name: 'React Patterns' },
    ])
  })

  // Deleting a collection by hand leaves its id in the items
  it('drops ids with no collection rather than emitting a hole', () => {
    const item: Item = {
      ...base,
      id: 'x',
      title: 'X',
      type: 'note',
      content: 'body',
      collectionIds: ['react-patterns', 'deleted-collection'],
    }

    expect(
      toDashboardItem(item, NOW, collectionsById, FILES).collections,
    ).toEqual([{ id: 'react-patterns', name: 'React Patterns' }])
  })

  it('formats updatedAt against the clock it is handed', () => {
    const item: Item = {
      ...base,
      id: 'x',
      title: 'X',
      type: 'note',
      content: 'b',
    }

    expect(
      toDashboardItem(item, NOW, collectionsById, FILES).updatedLabel,
    ).toBe('2d ago')
  })

  describe('the asset', () => {
    const image: Item = {
      ...base,
      id: 'x',
      title: 'X',
      type: 'image',
      fileName: 'a.png',
    }
    const withAsset = (asset?: ItemAsset) =>
      toDashboardItem(image, NOW, collectionsById, {
        path: '',
        asset,
        revision: '',
      })

    it('encodes each part of the path and keeps the slashes', () => {
      const path = 'images/sub dir/wide #1 100%?.png'

      expect(withAsset({ path, size: 1, version: '1-2.5' }).assetUrl).toBe(
        '/api/assets/images/sub%20dir/wide%20%231%20100%25%3F.png?v=1-2.5',
      )
    })

    it('has its size as a number and as text', () => {
      const asset = { path: 'images/a.png', size: 1536, version: '1' }

      expect(withAsset(asset)).toMatchObject({
        fileSize: 1536,
        sizeLabel: '1.5 KB',
      })
      expect(withAsset({ ...asset, size: 0 })).toMatchObject({
        fileSize: 0,
        sizeLabel: '0 B',
      })
    })

    it('has no address and no size when the file is missing', () => {
      expect(withAsset()).toMatchObject({
        assetUrl: null,
        fileSize: null,
        sizeLabel: null,
      })
    })
  })

  it('adds the path and both dates for the drawer', () => {
    const item: Item = {
      ...base,
      id: 'x',
      title: 'X',
      type: 'note',
      content: 'b',
    }

    expect(toDashboardItem(item, NOW, collectionsById, FILES)).toMatchObject({
      path: 'notes/x.md',
      createdLabel: 'Aug 1, 2026',
      updatedDateLabel: 'Aug 5, 2026',
    })
  })

  // A mistake here is silent: the button copies the wrong text
  describe('copyText', () => {
    const item = (over: Partial<Item> & Pick<Item, 'type'>): Item =>
      ({ ...base, id: 'x', title: 'Title', ...over }) as Item

    it.each([
      [
        'snippet',
        item({ type: 'snippet', content: 'const a = 1', language: 'ts' }),
        'const a = 1',
      ],
      [
        'command',
        item({ type: 'command', content: 'docker ps', language: 'bash' }),
        'docker ps',
      ],
      [
        'prompt',
        item({ type: 'prompt', content: 'Review this' }),
        'Review this',
      ],
      ['note', item({ type: 'note', content: 'Some prose' }), 'Some prose'],
      [
        'url',
        item({ type: 'url', url: 'https://example.com' }),
        'https://example.com',
      ],
      [
        'image',
        item({ type: 'image', fileName: 'diagram.png' }),
        'diagram.png',
      ],
      [
        'file with content',
        item({ type: 'file', fileName: 'c.json', content: '{}' }),
        '{}',
      ],
      [
        'file without content',
        item({ type: 'file', fileName: 'c.json' }),
        'c.json',
      ],
    ])('resolves a %s to its own payload', (_label, value, expected) => {
      expect(toDashboardItem(value, NOW, collectionsById, FILES).copyText).toBe(
        expected,
      )
    })

    it('never falls back to the title', () => {
      // Falling back to the title would hide the missing content
      const value = item({ type: 'note', content: '' })
      expect(toDashboardItem(value, NOW, collectionsById, FILES).copyText).toBe(
        '',
      )
    })
  })
})

describe('toDashboardCollection', () => {
  const collection: Collection = {
    id: 'c',
    name: 'C',
    updatedAt: '2026-08-05T12:00:00Z',
  }

  const typed = (id: string, type: Item['type']): Item =>
    ({
      ...base,
      id,
      title: id,
      type,
      content: 'x',
      language: 'ts',
      url: 'u',
      fileName: 'f',
    }) as Item

  it('counts its members and reports their dominant type', () => {
    const result = toDashboardCollection(collection, NOW, [
      typed('a', 'snippet'),
      typed('b', 'snippet'),
      typed('c', 'note'),
    ])

    expect(result.count).toBe(3)
    expect(result.dominantTypes).toEqual(['snippet'])
  })

  // This is the case with the muted dot and no icons
  it('reports no dominant type for a collection with no members', () => {
    const result = toDashboardCollection(collection, NOW, [])

    expect(result.count).toBe(0)
    expect(result.dominantTypes).toEqual([])
  })

  it('returns every tied type in priority order', () => {
    const result = toDashboardCollection(collection, NOW, [
      typed('a', 'note'),
      typed('b', 'image'),
      typed('c', 'file'),
    ])

    // TYPE_PRIORITY is snippet, prompt, command, note, file, image, url.
    expect(result.dominantTypes).toEqual(['note', 'file', 'image'])
  })
})
