import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { GET } from '@/app/api/search/route'
import { writeTextFile } from '@/lib/filesystem/read-write'
import { serializeFrontmatter } from '@/lib/markdown/frontmatter'
import type { SearchResult } from '@/types/search'

const failure = vi.hoisted(() => ({ error: undefined as unknown }))

vi.mock('@/lib/search', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/search')>()

  return {
    ...actual,
    searchItems: async (query: string) => {
      if (failure.error) throw failure.error
      return actual.searchItems(query)
    },
  }
})

const temporaryDirs: string[] = []
const originalPath = process.env.DEVVAULT_PATH

const makeVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-searchroute-'))
  temporaryDirs.push(root)
  await writeTextFile(
    root,
    'notes/zebra.md',
    serializeFrontmatter(
      {
        id: 'zebra',
        title: 'Zebra crossing',
        type: 'note',
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-01T12:00:00.000Z',
      },
      'Stripes on the road\nSECRET second line',
    ),
  )
  process.env.DEVVAULT_PATH = root
  return root
}

const get = (query?: string): Promise<Response> =>
  GET(
    new Request(
      query === undefined
        ? 'http://localhost/api/search'
        : `http://localhost/api/search?q=${encodeURIComponent(query)}`,
    ),
  )

const resultsOf = async (response: Response): Promise<SearchResult[]> =>
  ((await response.json()) as { results: SearchResult[] }).results

afterEach(async () => {
  failure.error = undefined
  process.env.DEVVAULT_PATH = originalPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('GET /api/search', () => {
  it('answers the results, never stored by the browser', async () => {
    await makeVault()

    const response = await get('stripes')

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect((await resultsOf(response)).map((r) => r.id)).toEqual(['zebra'])
  })

  it('sends the matched line and nothing else of the content', async () => {
    await makeVault()

    const response = await get('stripes')
    const text = await response.clone().text()
    const [result] = await resultsOf(response)

    expect(Object.keys(result).sort()).toEqual(
      ['highlights', 'id', 'snippet', 'title', 'type'].sort(),
    )
    expect(text).not.toContain('SECRET')
  })

  it('answers no results for a missing or short query', async () => {
    await makeVault()

    expect(await resultsOf(await get())).toEqual([])
    expect(await resultsOf(await get('z'))).toEqual([])
  })

  it('cuts a query longer than 200 characters', async () => {
    await makeVault()

    // Past the cut, `nomatch` would make the AND search fail
    const response = await get(`zebra${' '.repeat(250)}nomatch`)

    expect((await resultsOf(response)).map((r) => r.id)).toEqual(['zebra'])
  })

  it('answers 503 with no path when the vault is missing', async () => {
    const root = await makeVault()
    const missing = path.join(root, 'no', 'such', 'place')
    process.env.DEVVAULT_PATH = missing

    const response = await get('zebra')
    const body = (await response.json()) as { error: string }

    expect(response.status).toBe(503)
    expect(body.error).toContain('DEVVAULT_PATH')
    expect(body.error).not.toContain(root)
    expect(body.error).not.toContain(os.tmpdir())
  })

  it('answers 500 without details on an unexpected error', async () => {
    await makeVault()
    failure.error = new Error(`EACCES: ${os.tmpdir()}/secret`)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await get('zebra')
    log.mockRestore()

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Search failed.' })
  })
})
