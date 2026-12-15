import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { seedVault } from '@scripts/seed-vault'
import {
  getAllCollections,
  getCollectionById,
  getDashboardStats,
  getFavoriteItems,
  getItemById,
  getItemsByCollection,
  getItemsByType,
  getLinkedItem,
  getPinnedItems,
  getRecentCollections,
  getRecentItems,
  type ItemListOptions,
} from '@/lib/dashboard-data'
import { DEFAULT_COLLECTION_SORT, sortCollections } from '@/lib/collection-sort'
import {
  DEFAULT_ITEM_SORT,
  ITEM_SORT_OPTIONS,
  sortItems,
} from '@/lib/item-sort'
import { loadVault } from '@/lib/vault'

let root: string
const originalPath = process.env.DEVVAULT_PATH

// A fixed time, so labels like "2d ago" never change
const NOW = Date.parse('2026-08-07T12:00:00Z')

// The seed has 12 items, so one page holds every list
const ALL: ItemListOptions = { sort: DEFAULT_ITEM_SORT, page: 1, size: 25 }

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-data-'))
  await seedVault(root)
  process.env.DEVVAULT_PATH = root
})

afterAll(async () => {
  process.env.DEVVAULT_PATH = originalPath
  await fs.rm(root, { recursive: true, force: true })
})

describe('getDashboardStats', () => {
  it('reports the four counts the stat row renders', async () => {
    const stats = await getDashboardStats()

    expect(stats.map((s) => [s.id, s.value])).toEqual([
      ['items', 12],
      ['collections', 6],
      ['favorite-items', 5],
      ['pinned-items', 3],
    ])
  })
})

describe('getRecentItems', () => {
  it('caps at ten and takes the newest', async () => {
    const items = await getRecentItems(NOW)
    const { items: all } = await loadVault()

    expect(all.length).toBeGreaterThan(10)
    expect(items).toHaveLength(10)

    // The two it dropped must be the two oldest.
    const dropped = all
      .filter((item) => !items.some((r) => r.id === item.id))
      .map((item) => Date.parse(item.updatedAt))
    const kept = items.map((item) => Date.parse(item.updatedAt))

    expect(Math.max(...dropped)).toBeLessThanOrEqual(Math.min(...kept))
  })

  it('orders newest first', async () => {
    const items = await getRecentItems(NOW)

    for (let i = 1; i < items.length; i += 1) {
      expect(Date.parse(items[i - 1].updatedAt)).toBeGreaterThanOrEqual(
        Date.parse(items[i].updatedAt),
      )
    }
  })
})

describe('getPinnedItems and getFavoriteItems', () => {
  it('return only flagged items, and all of them', async () => {
    const { items: all } = await loadVault()

    const pinned = await getPinnedItems(NOW)
    expect(pinned).toHaveLength(all.filter((i) => i.pinned).length)
    expect(pinned.every((item) => item.pinned)).toBe(true)

    const { items: favorites } = await getFavoriteItems(ALL, NOW)
    expect(favorites).toHaveLength(all.filter((i) => i.favorite).length)
    expect(favorites.every((item) => item.favorite)).toBe(true)
  })
})

describe('getItemsByType', () => {
  it('returns exactly that type', async () => {
    const { items: snippets } = await getItemsByType('snippet', ALL, NOW)

    expect(snippets).toHaveLength(3)
    expect(snippets.every((item) => item.type === 'snippet')).toBe(true)
  })

  it('accounts for every item across all types', async () => {
    const { items } = await loadVault()
    const counts = await Promise.all(
      (
        [
          'snippet',
          'prompt',
          'note',
          'command',
          'file',
          'image',
          'url',
        ] as const
      ).map(async (type) => (await getItemsByType(type, ALL, NOW)).total),
    )

    expect(counts.reduce((a, b) => a + b, 0)).toBe(items.length)
  })
})

describe('getItemsByCollection', () => {
  it('returns the collection’s members', async () => {
    const { items } = await getItemsByCollection('devops-commands', ALL, NOW)

    expect(items).toHaveLength(4)
    for (const item of items) {
      expect(item.collectionIds).toContain('devops-commands')
    }
  })

  it('returns empty for a collection with no members and for an unknown id', async () => {
    await expect(
      getItemsByCollection('resources-links', ALL, NOW),
    ).resolves.toMatchObject({ items: [], total: 0 })
    await expect(getItemsByCollection('nope', ALL, NOW)).resolves.toMatchObject(
      { items: [], total: 0 },
    )
  })
})

describe('the sort of the item lists', () => {
  it.each(ITEM_SORT_OPTIONS)(
    'gives every list in order: $id',
    async ({ id }) => {
      const { items } = await loadVault()
      const options = { ...ALL, sort: id }
      const expected = (source: typeof items) =>
        sortItems(source, id).map((item) => item.id)

      expect(
        (await getItemsByType('snippet', options, NOW)).items.map((i) => i.id),
      ).toEqual(expected(items.filter((i) => i.type === 'snippet')))
      expect(
        (await getFavoriteItems(options, NOW)).items.map((i) => i.id),
      ).toEqual(expected(items.filter((i) => i.favorite)))
      expect(
        (await getItemsByCollection('devops-commands', options, NOW)).items.map(
          (i) => i.id,
        ),
      ).toEqual(
        expected(
          items.filter((i) => i.collectionIds.includes('devops-commands')),
        ),
      )
    },
  )
})

// A different order on the server would make the list jump on load
describe('the server pre-sort matches the client’s initial sort', () => {
  it('holds for the collections page', async () => {
    const all = await getAllCollections(NOW)

    expect(all.map((c) => c.id)).toEqual(
      sortCollections(
        all.map((c) => ({ ...c })),
        DEFAULT_COLLECTION_SORT,
      ).map((c) => c.id),
    )
  })
})

describe('getAllCollections and getRecentCollections', () => {
  it('return every collection, and the four most recent of them', async () => {
    const all = await getAllCollections(NOW)
    const recent = await getRecentCollections(NOW)

    expect(all).toHaveLength(6)
    expect(recent).toHaveLength(4)
    expect(recent.map((c) => c.id)).toEqual(all.slice(0, 4).map((c) => c.id))
  })

  it('carries the derived count and dominant types onto each collection', async () => {
    const all = await getAllCollections(NOW)
    const byId = new Map(all.map((c) => [c.id, c]))

    expect(byId.get('devops-commands')).toMatchObject({
      count: 4,
      dominantTypes: ['command'],
    })
    // The empty collection: no members, so no dominant type and a muted dot.
    expect(byId.get('resources-links')).toMatchObject({
      count: 0,
      dominantTypes: [],
    })
  })
})

describe('getItemById', () => {
  it('finds an item with its path, whatever its file is called', async () => {
    const { itemPaths } = await loadVault()

    for (const [id, itemPath] of itemPaths) {
      await expect(getItemById(id, NOW)).resolves.toMatchObject({
        id,
        path: itemPath,
      })
    }
  })

  it('gives an image its address and size once its file is there', async () => {
    const id = 'architecture-diagram'
    await expect(getItemById(id, NOW)).resolves.toMatchObject({
      assetUrl: null,
      fileSize: null,
    })

    const asset = path.join(root, 'images/architecture-diagram.png')
    await fs.writeFile(asset, 'x'.repeat(2048))
    await expect(getItemById(id, NOW)).resolves.toMatchObject({
      assetUrl: expect.stringMatching(
        /^\/api\/assets\/images\/architecture-diagram\.png\?v=2048-\d/,
      ),
      fileSize: 2048,
      sizeLabel: '2 KB',
    })
    await fs.rm(asset)
  })

  it('returns undefined for an unknown id', async () => {
    await expect(getItemById('nope', NOW)).resolves.toBeUndefined()
  })
})

describe('getLinkedItem', () => {
  it('takes the first id, like the browser does', async () => {
    const [first, second] = (await loadVault()).items

    await expect(
      getLinkedItem({ item: [first.id, second.id] }),
    ).resolves.toMatchObject({ id: first.id })
  })

  it('returns undefined without an id', async () => {
    await expect(getLinkedItem({})).resolves.toBeUndefined()
    await expect(getLinkedItem({ item: '' })).resolves.toBeUndefined()
  })
})

describe('getCollectionById', () => {
  it('finds a collection and returns undefined for an unknown id', async () => {
    await expect(getCollectionById('ai-prompts')).resolves.toMatchObject({
      name: 'AI Prompts',
    })
    await expect(getCollectionById('nope')).resolves.toBeUndefined()
  })
})

// Two times on one page would give one item two different ages
describe('the threaded clock', () => {
  it('produces the same label for the same item across accessors', async () => {
    const recent = await getRecentItems(NOW)
    const pinned = await getPinnedItems(NOW)

    const shared = pinned.find((p) => recent.some((r) => r.id === p.id))
    expect(shared).toBeDefined()

    const inRecent = recent.find((r) => r.id === shared?.id)
    expect(inRecent?.updatedLabel).toBe(shared?.updatedLabel)
  })

  it('moves the label when the clock moves', async () => {
    const [item] = await getRecentItems(NOW)
    const [later] = await getRecentItems(NOW + 400 * 24 * 60 * 60 * 1000)

    expect(item.updatedLabel).not.toBe(later.updatedLabel)
    expect(later.updatedLabel).toMatch(/y ago$/)
  })
})

describe('the pages of a list', () => {
  let bigRoot: string

  beforeAll(async () => {
    bigRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-pages-'))
    await fs.mkdir(path.join(bigRoot, 'notes'))
    await Promise.all(
      Array.from({ length: 30 }, (_, i) => {
        const name = `note-${String(i).padStart(2, '0')}`
        const day = String(30 - i).padStart(2, '0')
        const date = `2026-06-${day}T12:00:00Z`
        return fs.writeFile(
          path.join(bigRoot, 'notes', `${name}.md`),
          `---\nid: ${name}\ntitle: ${name}\ntype: note\nfavorite: true\ncollections: [big]\ncreatedAt: ${date}\nupdatedAt: ${date}\n---\n\nText\n`,
        )
      }),
    )
    process.env.DEVVAULT_PATH = bigRoot
  })

  afterAll(async () => {
    process.env.DEVVAULT_PATH = root
    await fs.rm(bigRoot, { recursive: true, force: true })
  })

  // Sorted after the cut, page 2 would hold other notes
  it.each([
    ['by type', (o: ItemListOptions) => getItemsByType('note', o, NOW)],
    [
      'of a collection',
      (o: ItemListOptions) => getItemsByCollection('big', o, NOW),
    ],
    ['of favorites', (o: ItemListOptions) => getFavoriteItems(o, NOW)],
  ])('sorts the whole list %s, then cuts it', async (_, load) => {
    const list = await load({ sort: 'name-desc', page: 2, size: 25 })

    expect(list.items.map(({ id }) => id)).toEqual([
      'note-04',
      'note-03',
      'note-02',
      'note-01',
      'note-00',
    ])
    expect(list).toMatchObject({ page: 2, pageCount: 2, total: 30 })
  })
})
