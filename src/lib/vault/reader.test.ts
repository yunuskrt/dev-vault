import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { seedVault } from '@scripts/seed-vault'
import { walkVault } from '@/lib/filesystem/walk'
import { readTextFile } from '@/lib/filesystem/read-write'
import {
  parseFrontmatter,
  serializeFrontmatter,
} from '@/lib/markdown/frontmatter'
import {
  collections as seedCollections,
  items as seedItems,
} from '@scripts/seed-data'
import { vaultGitignore } from '@/lib/vault/layout'
import { readVault } from '@/lib/vault/reader'
import type { Collection } from '@/types/vault'

const createSeededVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-test-'))
  await seedVault(root)
  return root
}

// The reader sorts by path, and the seed data has its own order
const byId = <T extends { id: string }>(records: readonly T[]): T[] =>
  [...records].sort((a, b) => a.id.localeCompare(b.id))

// The one field that is worked out on read
const withoutUpdatedAt = ({ updatedAt: _updatedAt, ...rest }: Collection) =>
  rest

describe('readVault over a freshly seeded vault', () => {
  let root: string
  let result: Awaited<ReturnType<typeof readVault>>

  beforeAll(async () => {
    root = await createSeededVault()
    result = await readVault(root)
  })

  afterAll(async () => {
    await fs.rm(root, { recursive: true, force: true })
  })

  it('loads every record with no errors', () => {
    expect(result.errors).toEqual([])
    expect(result.items).toHaveLength(12)
    expect(result.collections).toHaveLength(6)
  })

  it('reports where each record was read from (§3.2)', () => {
    // A title change moves the file, so the id alone can't find it
    expect(result.itemPaths.size).toBe(12)
    expect(result.collectionPaths.size).toBe(6)

    for (const item of result.items) {
      const path = result.itemPaths.get(item.id)
      expect(path).toBeDefined()
      expect(path?.endsWith('.md')).toBe(true)
    }

    for (const collection of result.collections) {
      expect(result.collectionPaths.get(collection.id)).toBe(
        `collections/${collection.id}.md`,
      )
    }
  })

  it('returns exactly the items the seed data describes', () => {
    expect(byId(result.items)).toEqual(byId(seedItems))
  })

  it('returns the collections the seed data describes, apart from updatedAt', () => {
    expect(byId(result.collections).map(withoutUpdatedAt)).toEqual(
      byId(seedCollections).map(withoutUpdatedAt),
    )
  })

  it('derives collection updatedAt as the newest member item', () => {
    const newestMember = (collectionId: string) =>
      seedItems
        .filter((item) => item.collectionIds.includes(collectionId))
        .map((item) => item.updatedAt)
        .sort()
        .at(-1)

    for (const collection of result.collections) {
      const expected = newestMember(collection.id)
      if (expected) expect(collection.updatedAt).toBe(expected)
    }
  })

  it('falls back to the file mtime for an empty collection', async () => {
    // `Resources & Links` is the vault's only collection with no members.
    const empty = result.collections.find((c) => c.id === 'resources-links')
    const stats = await fs.stat(
      path.join(root, 'collections/resources-links.md'),
    )

    expect(empty?.updatedAt).toBe(stats.mtime.toISOString())
  })

  // Without these dates the empty collection would look like the newest
  it('stamps each collection file mtime so the seeded dates survive', async () => {
    const empty = result.collections.find((c) => c.id === 'resources-links')
    const seeded = seedCollections.find((c) => c.id === 'resources-links')

    // Compared as times, because the file's time has milliseconds
    expect(Date.parse(empty?.updatedAt ?? '')).toBe(
      Date.parse(seeded?.updatedAt ?? ''),
    )

    // And it must not be the most recent collection in the vault.
    const newest = [...result.collections].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    )[0]
    expect(newest.id).not.toBe('resources-links')
  })

  // A real tie in the seed data, which sorting by id then settles
  it('derives an equal updatedAt for two collections sharing their newest member', async () => {
    const dateOf = (id: string) =>
      result.collections.find((c) => c.id === id)?.updatedAt

    expect(dateOf('context-files')).toBe(dateOf('devops-commands'))
  })

  it('round-trips every seeded file byte for byte', async () => {
    const files = (await walkVault(root)).filter((file) => file.endsWith('.md'))
    expect(files).toHaveLength(18)

    for (const file of files) {
      const raw = await readTextFile(root, file)
      const { data, body } = parseFrontmatter(raw)
      expect(
        serializeFrontmatter(data as Record<string, unknown>, body),
        `${file} did not round-trip`,
      ).toBe(raw)
    }
  })

  it('gives each item a short hash that changes with its file', async () => {
    expect(result.itemRevisions.size).toBe(12)

    const id = result.items[0].id
    const before = result.itemRevisions.get(id) ?? ''
    expect(before).toMatch(/^[\w-]{16}$/)
    expect((await readVault(root)).itemRevisions.get(id)).toBe(before)

    const file = path.join(root, result.itemPaths.get(id) ?? '')
    const text = await fs.readFile(file, 'utf8')
    await fs.writeFile(file, `${text}\n`)
    try {
      expect((await readVault(root)).itemRevisions.get(id)).not.toBe(before)
    } finally {
      await fs.writeFile(file, text)
    }
  })

  it('reads a binary item from its sidecar', () => {
    const image = result.items.find(
      (item) => item.id === 'architecture-diagram',
    )
    expect(image).toMatchObject({
      type: 'image',
      fileName: 'architecture-diagram.png',
    })
  })
})

describe('readVault over a damaged vault', () => {
  let root: string

  beforeAll(async () => {
    root = await createSeededVault()
  })

  afterAll(async () => {
    await fs.rm(root, { recursive: true, force: true })
  })

  const damage = async (
    file: string,
    edit: (raw: string) => string,
  ): Promise<void> => {
    const full = path.join(root, file)
    await fs.writeFile(full, edit(await fs.readFile(full, 'utf8')), 'utf8')
  }

  it('reports a file missing its type and still loads the rest', async () => {
    const file = 'notes/mongodb-index-strategy.md'
    await damage(file, (raw) => raw.replace('type: note\n', ''))

    const { items, errors } = await readVault(root)

    expect(items).toHaveLength(11)
    expect(errors).toHaveLength(1)
    expect(errors[0].path).toBe(file)
    expect(errors[0].message).toContain('type')
  })

  it('reports malformed YAML without throwing', async () => {
    await damage(
      'notes/mongodb-index-strategy.md',
      () => '---\nid: [unclosed\n---\n\nBody\n',
    )

    const { items, errors } = await readVault(root)

    expect(items).toHaveLength(11)
    expect(errors[0].message).toContain('not valid YAML')
  })

  it('reports two files claiming one id rather than picking one', async () => {
    const original = path.join(root, 'notes/docker-networking-notes.md')
    await fs.copyFile(original, path.join(root, 'notes/copy.md'))

    const { errors } = await readVault(root)
    const duplicate = errors.find((error) =>
      error.message.includes('duplicate id'),
    )

    expect(duplicate?.message).toContain('docker-networking-notes')
    // Both paths are named: one as the error's own, one in its message.
    expect([duplicate?.path, duplicate?.message].join(' ')).toContain(
      'notes/copy.md',
    )

    await fs.rm(path.join(root, 'notes/copy.md'))
  })

  it('reports a type that disagrees with its directory', async () => {
    await fs.copyFile(
      path.join(root, 'commands/prune-docker-system.md'),
      path.join(root, 'notes/prune-docker-system.md'),
    )

    const { errors } = await readVault(root)
    const mismatch = errors.find((error) =>
      error.message.includes('belongs in'),
    )

    expect(mismatch?.path).toBe('notes/prune-docker-system.md')
    expect(mismatch?.message).toContain('commands/')

    await fs.rm(path.join(root, 'notes/prune-docker-system.md'))
  })
})

describe('readVault over a link the actions would refuse', () => {
  it('still loads a link whose address is not http or https', async () => {
    // Only new input is checked: a vault from before stays readable
    const root = await createSeededVault()

    try {
      await fs.writeFile(
        path.join(root, 'links', 'old-link.md'),
        [
          '---',
          'id: old-link',
          'title: Old link',
          'type: url',
          'url: javascript:alert(1)',
          'createdAt: 2026-01-01T00:00:00.000Z',
          'updatedAt: 2026-01-01T00:00:00.000Z',
          '---',
          '',
        ].join('\n'),
        'utf8',
      )

      const { items, errors } = await readVault(root)

      expect(errors).toEqual([])
      expect(items.find((item) => item.id === 'old-link')).toMatchObject({
        type: 'url',
        url: 'javascript:alert(1)',
      })
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})

describe('assetPaths', () => {
  const sidecar = (id: string, type: string, fileName: string) =>
    [
      '---',
      `id: ${id}`,
      `title: ${id}`,
      `type: ${type}`,
      `fileName: '${fileName}'`,
      'createdAt: 2026-08-01T12:00:00Z',
      'updatedAt: 2026-08-01T12:00:00Z',
      '---',
      '',
    ].join('\n')

  it('holds only the assets that exist, wherever they are', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-assets-'))
    await fs.mkdir(path.join(root, 'images/sub dir'), { recursive: true })
    await fs.mkdir(path.join(root, 'files'))

    const write = (file: string, text: string) =>
      fs.writeFile(path.join(root, file), text)
    await write('images/sub dir/a #1.png', 'x')
    await write(
      'images/sub dir/a #1.png.md',
      sidecar('odd', 'image', 'a #1.png'),
    )
    await write('images/gone.png.md', sidecar('gone', 'image', 'gone.png'))
    await write('files/book.pdf', 'x')
    await write('files/book.pdf.md', sidecar('book', 'file', 'book.pdf'))

    const { items, assetPaths } = await readVault(root)

    expect(items).toHaveLength(3)
    expect(Object.fromEntries(assetPaths)).toEqual({
      odd: 'images/sub dir/a #1.png',
      book: 'files/book.pdf',
    })

    await fs.rm(root, { recursive: true, force: true })
  })
})

describe('readVault over a Markdown file that was uploaded', () => {
  let root: string

  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-md-asset-'))
    await fs.mkdir(path.join(root, 'files'))
  })

  afterAll(async () => {
    await fs.rm(root, { recursive: true, force: true })
  })

  const write = (file: string, data: Record<string, unknown>) =>
    fs.writeFile(path.join(root, file), serializeFrontmatter(data, ''))

  it('reads only its own `.md`, and still reports a `.md` without one', async () => {
    // It looks like an item, but the file beside it says it is an asset
    await write('files/readme.md', {
      id: 'inner',
      title: 'Inner',
      type: 'file',
      createdAt: '2026-12-15T09:00:00Z',
      updatedAt: '2026-12-15T09:00:00Z',
    })
    await write('files/readme.md.md', {
      id: 'outer',
      title: 'Outer',
      type: 'file',
      fileName: 'readme.md',
      createdAt: '2026-12-15T09:00:00Z',
      updatedAt: '2026-12-15T09:00:00Z',
    })
    await fs.writeFile(path.join(root, 'files/stray.md'), '# No frontmatter')

    const result = await readVault(root)

    expect(result.items.map(({ id }) => id)).toEqual(['outer'])
    expect(result.assetPaths.get('outer')).toBe('files/readme.md')
    expect(result.errors.map(({ path }) => path)).toEqual(['files/stray.md'])
  })
})

describe('readVault over a directory that is not a vault', () => {
  it('returns empty rather than throwing', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-empty-'))
    await fs.writeFile(path.join(root, 'README.md'), '# Not a vault\n', 'utf8')

    const result = await readVault(root)

    // The user may keep other Markdown files beside the vault's own
    expect(result).toEqual({
      items: [],
      collections: [],
      errors: [],
      itemPaths: new Map(),
      collectionPaths: new Map(),
      assetPaths: new Map(),
      itemRevisions: new Map(),
    })

    await fs.rm(root, { recursive: true, force: true })
  })
})

describe('seedVault', () => {
  it('refuses a vault that already has content unless forced', async () => {
    const root = await createSeededVault()

    await expect(seedVault(root)).rejects.toThrow(/already has content/)
    await expect(seedVault(root, { force: true })).resolves.toBeInstanceOf(
      Array,
    )

    await fs.rm(root, { recursive: true, force: true })
  })

  it('writes the tree from architecture §3.1', async () => {
    const root = await createSeededVault()
    const walked = await walkVault(root)

    expect(walked.filter((f) => f.startsWith('collections/'))).toHaveLength(6)
    expect(walked.filter((f) => f.endsWith('.md'))).toHaveLength(18)

    // Dotfiles are outside the walk, so they are checked directly.
    await expect(
      fs.readFile(path.join(root, '.devvault/config.json'), 'utf8'),
    ).resolves.toContain('"schemaVersion": 1')
    // Only that the file is written. `layout.test.ts` checks what it ignores
    await expect(
      fs.readFile(path.join(root, '.gitignore'), 'utf8'),
    ).resolves.toBe(vaultGitignore())

    await fs.rm(root, { recursive: true, force: true })
  })
})
