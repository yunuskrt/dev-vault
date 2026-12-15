import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { seedVault } from '@scripts/seed-vault'
import { countTags, listVaultTags } from '@/lib/vault/tags'
import type { Item } from '@/types/vault'

const note = (id: string, tags: string[]): Item => ({
  id,
  type: 'note',
  title: id,
  content: '',
  tags,
  collectionIds: [],
  favorite: false,
  pinned: false,
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt: '2026-12-01T12:00:00.000Z',
})

describe('countTags', () => {
  it('counts each tag once per item, most used first', () => {
    expect(
      countTags([
        note('a', ['git', 'docker']),
        note('b', ['docker']),
        note('c', ['docker', 'aws']),
      ]),
    ).toEqual([
      { tag: 'docker', count: 3 },
      { tag: 'aws', count: 1 },
      { tag: 'git', count: 1 },
    ])
  })

  it('joins spellings that differ only in case, keeping the most used', () => {
    expect(
      countTags([
        note('a', ['React']),
        note('b', ['react']),
        note('c', ['react']),
      ]),
    ).toEqual([{ tag: 'react', count: 3 }])
  })

  it('counts a tag an item has twice, in two cases, once', () => {
    expect(countTags([note('a', ['Git', 'git'])])).toEqual([
      { tag: 'Git', count: 1 },
    ])
  })

  it('gives nothing for a vault without tags', () => {
    expect(countTags([note('a', [])])).toEqual([])
  })
})

describe('listVaultTags', () => {
  let root: string
  const originalPath = process.env.DEVVAULT_PATH

  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-tags-'))
    await seedVault(root)
    process.env.DEVVAULT_PATH = root
  })

  afterAll(async () => {
    process.env.DEVVAULT_PATH = originalPath
    await fs.rm(root, { recursive: true, force: true })
  })

  it("reads the vault's tags from disk", async () => {
    const tags = await listVaultTags()

    expect(tags.slice(0, 3)).toEqual([
      { tag: 'docker', count: 2 },
      { tag: 'git', count: 2 },
      { tag: 'react', count: 2 },
    ])
    expect(tags.map(({ tag }) => tag)).toContain('mongodb')
  })
})
