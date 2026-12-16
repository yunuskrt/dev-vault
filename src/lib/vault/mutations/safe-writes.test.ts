import fs from 'node:fs/promises'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  commitAll,
  createCollection,
  createItem,
  deleteCollection,
  deleteItem,
  setItemFlag,
  updateCollection,
  updateItem,
} from '@/lib/vault/mutations'
import {
  commitEverything,
  contents,
  git,
  makeVault,
  note,
  setUpVaults,
} from '@/lib/vault/mutations/test-vault'
import { readVault } from '@/lib/vault/reader'

setUpVaults()

describe('concurrent mutations', () => {
  it.each([true, false])(
    'keeps every item when names meet, with Git: %s',
    async (repo) => {
      const root = await makeVault({ repo })
      const first = await createItem({ ...note('First'), content: 'one' })
      const second = await createItem({ ...note('Second'), content: 'two' })

      await Promise.all([
        updateItem(first.data.id, { title: 'Docker' }),
        updateItem(second.data.id, { title: 'Docker' }),
        createItem({ ...note('Docker'), content: 'three' }),
      ])

      const { items, errors } = await readVault(root)
      expect(errors).toEqual([])
      expect(
        items.map((item) => ('content' in item ? item.content : '')).sort(),
      ).toEqual(['one', 'three', 'two'])
      expect((await fs.readdir(path.join(root, 'notes'))).sort()).toEqual([
        'docker-2.md',
        'docker-3.md',
        'docker.md',
      ])
    },
  )

  it('keeps both a favorite and a pin set at the same moment', async () => {
    await makeVault()
    const { data } = await createItem(note('Docker'))

    await Promise.all([
      setItemFlag(data.id, 'favorite', true),
      setItemFlag(data.id, 'pinned', true),
    ])

    const { items } = await readVault(process.env.DEVVAULT_PATH ?? '')
    expect(items[0]).toMatchObject({ favorite: true, pinned: true })
  })

  it.each([true, false])(
    'does not bring an item back after its delete, with Git: %s',
    async (repo) => {
      const root = await makeVault({ repo })
      const { data } = await createItem(note('Docker'))
      if (repo) commitEverything(root)

      const [deleted, ...others] = await Promise.allSettled([
        deleteItem(data.id),
        setItemFlag(data.id, 'favorite', true),
        updateItem(data.id, { title: 'Docker again' }),
      ])

      // Any of the three can be first, so the others may be saved before it
      expect(deleted.status).toBe('fulfilled')
      for (const result of others) {
        if (result.status === 'fulfilled') continue
        expect(result.reason).toMatchObject({ code: 'ITEM_NOT_FOUND' })
      }
      const { items, errors } = await readVault(root)
      expect({ items, errors }).toEqual({ items: [], errors: [] })
    },
  )

  it('both succeed rather than colliding on index.lock (verification item 5)', async () => {
    // Without the queue these fail now and then on Git's lock
    const root = await makeVault()

    const results = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        createItem(note(`Concurrent note ${index}`)),
      ),
    )

    expect(results).toHaveLength(6)

    const vault = await readVault(root)
    expect(vault.items).toHaveLength(6)
    expect(vault.errors).toEqual([])

    expect(new Set(vault.items.map((item) => item.id)).size).toBe(6)

    const staged = git(root, 'status', '--porcelain').trim().split('\n')
    expect(staged).toHaveLength(6)
    expect(staged.every((line) => line.startsWith('A  notes/'))).toBe(true)
  })
})

describe('while another program holds the Git lock', () => {
  const holdLock = async (root: string): Promise<() => Promise<void>> => {
    const lock = path.join(root, '.git', 'index.lock')
    await fs.writeFile(lock, '', 'utf8')
    return () => fs.rm(lock)
  }

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('saves a new item, and the next commit picks it up', async () => {
    const root = await makeVault()
    const release = await holdLock(root)

    const { data } = await createItem(note('Docker networking'))

    expect(data.id).toBe('docker-networking')
    expect(await fs.readdir(path.join(root, 'notes'))).toEqual([
      'docker-networking.md',
    ])
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('Another Git operation is in progress'),
    )

    await release()
    expect((await commitAll()).files).toBe(1)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('saves an edit, a flag and a collection', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))
    commitEverything(root)
    const release = await holdLock(root)

    await updateItem('docker-networking', { content: 'Edited.' })
    await setItemFlag('docker-networking', 'pinned', true)
    await createCollection({ name: 'DevOps' })
    await updateCollection('devops', { description: 'Servers' })

    const vault = await readVault(root)
    expect(vault.items[0]).toMatchObject({ content: 'Edited.', pinned: true })
    expect(vault.collections[0].description).toBe('Servers')

    await release()
    expect((await commitAll()).files).toBe(2)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('refuses a delete or a title change, and changes nothing', async () => {
    const root = await makeVault()
    await createCollection({ name: 'DevOps' })
    await createItem({
      ...note('Docker networking'),
      collectionIds: ['devops'],
    })
    commitEverything(root)
    const before = await contents(root)
    await holdLock(root)

    const attempts = await Promise.allSettled([
      deleteItem('docker-networking'),
      updateItem('docker-networking', { title: 'Renamed' }),
      deleteCollection('devops'),
    ])

    expect(
      attempts.map((attempt) =>
        attempt.status === 'rejected' ? attempt.reason.code : 'succeeded',
      ),
    ).toEqual(['INDEX_LOCKED', 'INDEX_LOCKED', 'INDEX_LOCKED'])
    expect(await contents(root)).toEqual(before)
  })

  it('still reports a commit that fails', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await holdLock(root)

    await expect(commitAll()).rejects.toMatchObject({ code: 'INDEX_LOCKED' })
  })
})

describe('with a broken .devvault/config.json', () => {
  const breakConfig = async (root: string): Promise<void> => {
    await fs.mkdir(path.join(root, '.devvault'), { recursive: true })
    await fs.writeFile(path.join(root, '.devvault/config.json'), '{ broken')
  }

  it('refuses every change before anything is written', async () => {
    const root = await makeVault()
    await createCollection({ name: 'DevOps' })
    await createItem({
      ...note('Docker networking'),
      collectionIds: ['devops'],
    })
    await breakConfig(root)
    commitEverything(root)
    const before = await contents(root)

    const attempts = await Promise.allSettled([
      createItem(note('Nginx config')),
      updateItem('docker-networking', { title: 'Renamed' }),
      setItemFlag('docker-networking', 'pinned', true),
      deleteItem('docker-networking'),
      createCollection({ name: 'Servers' }),
      updateCollection('devops', { description: 'Servers' }),
      deleteCollection('devops'),
    ])

    expect(
      attempts.map((attempt) =>
        attempt.status === 'rejected' ? attempt.reason.code : 'succeeded',
      ),
    ).toEqual(attempts.map(() => 'CONFIG_INVALID'))
    expect(await contents(root)).toEqual(before)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('still commits what is already saved', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await breakConfig(root)

    expect((await commitAll()).files).toBe(2)
  })
})
