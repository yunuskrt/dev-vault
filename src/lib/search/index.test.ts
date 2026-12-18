import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import MiniSearch from 'minisearch'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { writeTextFile } from '@/lib/filesystem/read-write'
import { serializeFrontmatter } from '@/lib/markdown/frontmatter'
import { matchItems, searchItems } from '@/lib/search'
import { MAX_RESULTS } from '@/lib/search/limits'
import { itemFilePath } from '@/lib/vault/layout'
import { itemBody, toItemFrontmatter } from '@/lib/vault/schema'
import type { SearchResult } from '@/types/search'
import type { Item } from '@/types/vault'

const STAMP = '2026-12-01T12:00:00.000Z'

const base = {
  collectionIds: [],
  tags: [],
  favorite: false,
  pinned: false,
  createdAt: STAMP,
  updatedAt: STAMP,
}

const note = (id: string, title: string, content = '', extra = {}): Item => ({
  ...base,
  id,
  title,
  type: 'note',
  content,
  ...extra,
})

const ITEMS: Item[] = [
  note('docker-net', 'Docker Networking', 'Use a bridge network.'),
  note('docker-vol', 'Docker Volumes', 'Mount a folder.'),
  note('body-only', 'Container notes', 'First line\nRun docker compose up'),
  note('tagged', 'Plain title', '', { tags: ['kubernetes'] }),
  note('described', 'Another title', '', {
    description: 'About the reverse proxy',
  }),
  {
    ...base,
    id: 'git-cmd',
    title: 'Undo a commit',
    type: 'command',
    content: 'git reset HEAD~1',
    language: 'bash',
  },
  {
    ...base,
    id: 'link',
    title: 'Docs',
    type: 'url',
    url: 'https://vitejs.dev',
  },
  {
    ...base,
    id: 'pic',
    title: 'Diagram',
    type: 'image',
    fileName: 'architecture.png',
  },
  note('turkish', 'Şifre ve çay', 'İstanbul ofisi, göl kenarı'),
  note('title-word', 'Pandas tips for cleaning large data frames', 'Notes'),
  note('content-word', 'Data', 'pandas'),
  note('tag-word', 'Columnar library', '', {
    tags: ['polars', 'arrow', 'columnar'],
  }),
  note('tag-content', 'Other', 'We use polars for fast frames'),
]

let root: string
const originalPath = process.env.DEVVAULT_PATH

const writeItem = (item: Item): Promise<void> =>
  writeTextFile(
    root,
    itemFilePath(
      item.type,
      item.id,
      'fileName' in item ? item.fileName : undefined,
    ),
    serializeFrontmatter(toItemFrontmatter(item), itemBody(item)),
  )

const ids = (results: SearchResult[]): string[] => results.map((r) => r.id)

const slice = (text: string, [start, end]: [number, number]): string =>
  text.slice(start, end)

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-search-'))
  process.env.DEVVAULT_PATH = root
  for (const item of ITEMS) await writeItem(item)
})

afterAll(async () => {
  process.env.DEVVAULT_PATH = originalPath
  await fs.rm(root, { recursive: true, force: true })
})

describe('searchItems — what it finds', () => {
  it.each([
    ['a title', 'volumes', 'docker-vol'],
    ['a tag', 'kubernetes', 'tagged'],
    ['a description', 'proxy', 'described'],
    ['the content', 'compose', 'body-only'],
    ['a URL', 'vitejs', 'link'],
    ['a file name', 'architecture', 'pic'],
    ['a type', 'command', 'git-cmd'],
  ])('finds an item by %s', async (_, query, id) => {
    expect(ids(await searchItems(query))).toContain(id)
  })

  it('needs every word to match', async () => {
    expect(ids(await searchItems('docker bridge'))).toEqual(['docker-net'])
  })

  it('matches the start of a word', async () => {
    expect(ids(await searchItems('netw'))).toEqual(['docker-net'])
  })

  it('allows a typo in a long word only', async () => {
    expect(ids(await searchItems('netwrk'))).toEqual(['docker-net'])
    // One letter off, but three letters: `gat` must not find `git`
    expect(await searchItems('gat')).toEqual([])
  })

  it('ignores accents and Turkish letters', async () => {
    expect(ids(await searchItems('sifre'))).toEqual(['turkish'])
    expect(ids(await searchItems('şifre'))).toEqual(['turkish'])
    expect(ids(await searchItems('istanbul'))).toEqual(['turkish'])
    // Too short for a typo, so only folding can match these
    expect(ids(await searchItems('cay'))).toEqual(['turkish'])
    expect(ids(await searchItems('gol'))).toEqual(['turkish'])
  })

  it('puts a match in the title above one in the content', async () => {
    expect(ids(await searchItems('pandas'))).toEqual([
      'title-word',
      'content-word',
    ])
  })

  it('puts a match in a tag above one in the content', async () => {
    expect(ids(await searchItems('polars'))).toEqual([
      'tag-word',
      'tag-content',
    ])
  })

  it('answers nothing for a query under two characters', async () => {
    expect(await searchItems('d')).toEqual([])
    expect(await searchItems('   d  ')).toEqual([])
    expect(await searchItems('')).toEqual([])
  })
})

describe('searchItems — what a result holds', () => {
  it('gives the matched line, with the words marked', async () => {
    const [result] = await searchItems('compose')

    expect(result.snippet).toBe('Run docker compose up')
    expect(
      result.highlights.snippet.map((r) => slice('Run docker compose up', r)),
    ).toEqual(['compose'])
  })

  it('marks the matched words in the title', async () => {
    const [result] = await searchItems('docker netw')

    expect(result.highlights.title.map((r) => slice(result.title, r))).toEqual([
      'Docker',
      'Networking',
    ])
  })

  it('has no snippet when only the title matched', async () => {
    const [result] = await searchItems('volumes')

    expect(result.snippet).toBeUndefined()
    expect(result.highlights.snippet).toEqual([])
  })

  it('takes the snippet from the description', async () => {
    const [result] = await searchItems('proxy')

    expect(result.snippet).toBe('About the reverse proxy')
  })

  it('cuts a long line around the match', async () => {
    const line = `${'lorem '.repeat(40)}needle ${'ipsum '.repeat(40)}`
    await writeItem(note('long', 'Long line', line))

    const [result] = await searchItems('needle')
    const snippet = result.snippet ?? ''

    expect(snippet.startsWith('…')).toBe(true)
    expect(snippet.endsWith('…')).toBe(true)
    expect(snippet.length).toBeLessThanOrEqual(122)
    expect(result.highlights.snippet.map((r) => slice(snippet, r))).toEqual([
      'needle',
    ])
  })

  it(`returns at most ${MAX_RESULTS} results`, async () => {
    for (let i = 0; i < MAX_RESULTS + 5; i++) {
      await writeItem(note(`many-${i}`, `Many ${i}`, 'shared zucchini'))
    }

    expect(await searchItems('zucchini')).toHaveLength(MAX_RESULTS)
  })

  it('filters by type before the cut, so a later match still shows', async () => {
    for (let i = 0; i < MAX_RESULTS + 5; i++) {
      await writeItem(note(`kale-${i}`, `Kale kale ${i}`, 'kale'))
    }
    await writeItem({
      ...base,
      id: 'kale-link',
      title: 'Recipes',
      type: 'url',
      url: 'https://example.com/kale',
    })

    const links = await matchItems('kale', 'url')
    expect(links.map(({ item }) => item.id)).toEqual(['kale-link'])
  })
})

describe('searchItems — keeping the index', () => {
  it('sees a new, changed or deleted item on the next search', async () => {
    expect(await searchItems('walrus')).toEqual([])

    await writeItem(note('walrus', 'Walrus facts'))
    expect(ids(await searchItems('walrus'))).toEqual(['walrus'])

    await writeItem(note('walrus', 'Seal facts'))
    expect(await searchItems('walrus')).toEqual([])
    expect(ids(await searchItems('seal'))).toEqual(['walrus'])

    await fs.rm(path.join(root, itemFilePath('note', 'walrus')))
    expect(await searchItems('seal')).toEqual([])
  })

  it('builds the index once while the vault stays the same', async () => {
    await searchItems('docker')
    const addAll = vi.spyOn(MiniSearch.prototype, 'addAll')

    await searchItems('docker')
    await searchItems('pandas')

    expect(addAll).not.toHaveBeenCalled()
    addAll.mockRestore()
  })
})
