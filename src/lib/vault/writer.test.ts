import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterAll, describe, expect, it, vi } from 'vitest'

import { parseFrontmatter } from '@/lib/markdown/frontmatter'
import { itemFrontmatterSchema, toItem } from '@/lib/vault/schema'
import {
  deleteFiles,
  moveFile,
  newItemPath,
  renamedItemPath,
  serializeItem,
  slugify,
  uniqueSlug,
  vaultFileExists,
  takenNames,
  writeItem,
  writeNewCollection,
  writeNewFile,
  writeNewItem,
} from '@/lib/vault/writer'
import type { Item } from '@/types/vault'

const temporaryDirs: string[] = []

const makeVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-writer-'))
  temporaryDirs.push(root)
  return root
}

afterAll(async () => {
  await Promise.all(
    temporaryDirs.map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

const note = (overrides: Partial<Item> = {}): Item =>
  ({
    id: 'docker-networking',
    title: 'Docker networking',
    type: 'note',
    collectionIds: [],
    tags: ['docker'],
    favorite: false,
    pinned: false,
    content: 'Bridge networks are the default.',
    createdAt: '2026-08-01T12:00:00Z',
    updatedAt: '2026-08-01T12:00:00Z',
    ...overrides,
  }) as Item

describe('slugify', () => {
  it('reduces a title to a filename-safe slug', () => {
    expect(slugify('Docker Networking')).toBe('docker-networking')
    expect(slugify('useDebounce hook')).toBe('usedebounce-hook')
    expect(slugify('pandas: filter & sort!')).toBe('pandas-filter-sort')
  })

  it('keeps accented letters readable rather than dropping them', () => {
    // The accent is split off and removed, so the letter stays
    expect(slugify('Café résumé')).toBe('cafe-resume')
  })

  it('produces nothing that could escape a directory', () => {
    // `resolveInVault` is the real check. This keeps normal titles clear of it
    for (const hostile of [
      '../../etc/passwd',
      '/etc/passwd',
      'C:\\Windows\\System32',
      '.hidden',
      'a/b/c',
    ]) {
      const slug = slugify(hostile)
      expect(slug).toMatch(/^[a-z0-9-]+$/)
      expect(slug).not.toContain('..')
      expect(slug).not.toContain('/')
      expect(slug.startsWith('.')).toBe(false)
    }
  })

  it('falls back rather than returning an empty string', () => {
    // An empty slug would give `.md`, which the reader skips as hidden
    expect(slugify('!!!')).toBe('item')
    expect(slugify('日本語')).toBe('item')
    expect(slugify('')).toBe('item')
  })

  it('bounds the length without leaving a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(78)} tail`)
    expect(slug.length).toBeLessThanOrEqual(80)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('uniqueSlug', () => {
  it('returns the plain slug when nothing claims it', () => {
    expect(uniqueSlug('Docker networking', () => false)).toBe(
      'docker-networking',
    )
  })

  it('appends -2, -3 on collision (§3.2)', () => {
    const taken = new Set(['docker-networking', 'docker-networking-2'])
    expect(uniqueSlug('Docker networking', (c) => taken.has(c))).toBe(
      'docker-networking-3',
    )
  })
})

describe('newItemPath', () => {
  it('files an item under its type directory', () => {
    expect(newItemPath('note', 'docker-networking')).toBe(
      'notes/docker-networking.md',
    )
    expect(newItemPath('url', 'react-docs')).toBe('links/react-docs.md')
  })

  it('names a binary item for its asset, not its slug (§3.5)', () => {
    // The sidecar has to sit beside the file it describes.
    expect(newItemPath('image', 'architecture-diagram', 'diagram.png')).toBe(
      'images/diagram.png.md',
    )
  })
})

describe('takenNames', () => {
  // Windows makes links only in Developer Mode
  it.skipIf(process.platform === 'win32')(
    'lists everything in the folder in lower case',
    async () => {
      const root = await makeVault()
      await fs.mkdir(path.join(root, 'notes/Sub'), { recursive: true })
      await fs.writeFile(path.join(root, 'notes/A.md'), '')
      await fs.symlink('nowhere', path.join(root, 'notes/Link.md'))

      expect(await takenNames(root, 'notes')).toEqual(
        new Set(['a.md', 'link.md', 'sub']),
      )
    },
  )

  it('leaves out the file that gets a new name', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'notes'))
    await fs.writeFile(path.join(root, 'notes/A.md'), '')

    expect(await takenNames(root, 'notes', 'notes/A.md')).toEqual(new Set())
  })

  it('is empty without the folder, but hides no other error', async () => {
    const root = await makeVault()
    await fs.writeFile(path.join(root, 'notes'), 'a file')

    expect(await takenNames(root, 'links')).toEqual(new Set())
    await expect(takenNames(root, 'notes')).rejects.toThrow('ENOTDIR')
  })
})

describe('renamedItemPath', () => {
  const free = new Set<string>()

  it('returns the new path when the title changed', () => {
    expect(
      renamedItemPath(
        note({ title: 'Docker DNS' }),
        'notes/docker-networking.md',
        free,
      ),
    ).toBe('notes/docker-dns.md')
  })

  it('returns null when the basename would not change', () => {
    // Editing a description must not produce a rename.
    expect(
      renamedItemPath(note(), 'notes/docker-networking.md', free),
    ).toBeNull()
  })

  it('keeps the item in whatever directory the user filed it under', () => {
    // The user put it in this folder, so a new title must not move it out
    expect(
      renamedItemPath(
        note({ type: 'snippet', title: 'Use throttle', language: 'ts' }),
        'snippets/react/use-debounce.md',
        free,
      ),
    ).toBe('snippets/react/use-throttle.md')
  })

  it('never renames a binary item', () => {
    // Its path tracks the asset filename, not the title.
    const image = note({
      type: 'image',
      title: 'A new title',
      fileName: 'diagram.png',
    })
    expect(renamedItemPath(image, 'images/diagram.png.md', free)).toBeNull()
  })

  it('avoids colliding with an existing file', () => {
    const taken = new Set(['docker-dns.md'])
    expect(
      renamedItemPath(
        note({ title: 'Docker DNS' }),
        'notes/docker-networking.md',
        taken,
      ),
    ).toBe('notes/docker-dns-2.md')
  })
})

describe('writeItem', () => {
  it('writes a file the schema reads back as the same item', async () => {
    const root = await makeVault()
    const item = note()

    await writeItem(root, item, 'notes/docker-networking.md')

    const raw = await fs.readFile(
      path.join(root, 'notes/docker-networking.md'),
      'utf8',
    )
    const { data, body } = parseFrontmatter(raw)
    const parsed = itemFrontmatterSchema.parse(data)

    expect(toItem(parsed, body)).toEqual(item)
  })

  it('creates the type directory when it does not exist yet', async () => {
    const root = await makeVault()
    await writeItem(root, note(), 'notes/nested/deep/thing.md')

    expect(await vaultFileExists(root, 'notes/nested/deep/thing.md')).toBe(true)
  })

  it('writes every key it knows over the value already in the file', async () => {
    // A key missing from the known list would keep the old value forever
    const full = (version: 1 | 2): Item[] => {
      const shared = {
        id: `item-${version}`,
        title: `Title ${version}`,
        description: `Description ${version}`,
        collectionIds: [`collection-${version}`],
        tags: [`tag-${version}`],
        favorite: version === 1,
        pinned: version === 1,
        createdAt: `2026-0${version}-01T12:00:00Z`,
        updatedAt: `2026-0${version}-02T12:00:00Z`,
      }
      return [
        {
          ...shared,
          type: 'snippet',
          language: `lang-${version}`,
          content: 'x',
        },
        { ...shared, type: 'url', url: `https://example.com/${version}` },
        { ...shared, type: 'image', fileName: `image-${version}.png` },
        {
          ...shared,
          type: 'file',
          fileName: `file-${version}.txt`,
          language: `lang-${version}`,
          content: 'x',
        },
      ] as Item[]
    }
    const root = await makeVault()
    const [before, after] = [full(1), full(2)]

    for (const [index, item] of after.entries()) {
      const file = `items/${item.type}.md`
      await writeItem(root, before[index], file)
      await writeItem(root, item, file)

      const raw = await fs.readFile(path.join(root, file), 'utf8')
      expect(raw).toBe(serializeItem(item))
    }
  })

  it('serializes identically for an identical item', () => {
    // The comparison `updateItem` relies on to avoid a no-op write.
    expect(serializeItem(note())).toBe(serializeItem(note()))
  })
})

describe('writeNewCollection', () => {
  it('writes the description as the body', async () => {
    const root = await makeVault()
    const file = 'collections/react-patterns.md'
    const collection = {
      id: 'react-patterns',
      name: 'React Patterns',
      description: 'Hooks and\r\ncomponent patterns.',
      updatedAt: '2026-08-01T12:00:00Z',
    }

    expect(await writeNewCollection(root, collection, file)).toBe(true)

    const raw = await fs.readFile(path.join(root, file), 'utf8')
    // Or every item save would rewrite its collections too
    expect(raw).not.toContain('updatedAt')
    expect(raw).toContain('Hooks and\ncomponent patterns.')
  })
})

describe('writeNewItem', () => {
  it('writes the same bytes as a later save of the item', async () => {
    const root = await makeVault()
    const item = note({ content: 'one\r\ntwo' } as Partial<Item>)

    expect(await writeNewItem(root, item, 'notes/new.md')).toBe(true)
    await writeItem(root, item, 'notes/saved.md')

    const read = (file: string) => fs.readFile(path.join(root, file), 'utf8')
    expect(await read('notes/new.md')).toBe(await read('notes/saved.md'))
    expect(await read('notes/new.md')).not.toContain('\r')
  })
})

describe('writeNewFile', () => {
  const bytes = new TextEncoder().encode('NEW')

  it('creates the folder and the file', async () => {
    const root = await makeVault()

    expect(await writeNewFile(root, 'images/a.png', bytes)).toBe(true)
    expect(await fs.readFile(path.join(root, 'images/a.png'), 'utf8')).toBe(
      'NEW',
    )
  })

  it('says so when the name is taken, and leaves that file alone', async () => {
    const root = await makeVault()
    await fs.writeFile(path.join(root, 'a.txt'), 'OLD')

    expect(await writeNewFile(root, 'a.txt', bytes)).toBe(false)
    expect(await fs.readFile(path.join(root, 'a.txt'), 'utf8')).toBe('OLD')
  })

  it('removes a file that the disk took only half of', async () => {
    const root = await makeVault()
    const writeFile = fs.writeFile
    const spy = vi.spyOn(fs, 'writeFile').mockImplementation(async (file) => {
      await writeFile(file, 'N')
      throw new Error('disk full')
    })

    await expect(writeNewFile(root, 'a.txt', bytes)).rejects.toThrow(
      'disk full',
    )
    spy.mockRestore()

    expect(await fs.readdir(root)).toEqual([])
  })
})

describe('moveFile', () => {
  it('moves a file and creates the destination directory', async () => {
    const root = await makeVault()
    await writeItem(root, note(), 'notes/docker-networking.md')

    await moveFile(root, 'notes/docker-networking.md', 'notes/dns/docker.md')

    expect(await vaultFileExists(root, 'notes/docker-networking.md')).toBe(
      false,
    )
    expect(await vaultFileExists(root, 'notes/dns/docker.md')).toBe(true)
  })
})

describe('deleteFiles', () => {
  it('removes files and tolerates one that is already gone', async () => {
    const root = await makeVault()
    await writeItem(root, note(), 'notes/docker-networking.md')

    await deleteFiles(root, ['notes/docker-networking.md', 'notes/absent.md'])

    expect(await vaultFileExists(root, 'notes/docker-networking.md')).toBe(
      false,
    )
  })
})
