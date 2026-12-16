import fs from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  createCollection,
  createItem,
  deleteCollection,
  updateCollection,
} from '@/lib/vault/mutations'
import {
  commitEverything,
  git,
  makeVault,
  renameByHand,
  setUpVaults,
  note,
} from '@/lib/vault/mutations/test-vault'
import { readVault } from '@/lib/vault/reader'

setUpVaults()

describe('collections', () => {
  it('creates one with a slugified id and no stored updatedAt (§3.4)', async () => {
    const root = await makeVault()

    const { data, paths } = await createCollection({
      name: 'React Patterns',
      description: 'Hooks and components.',
    })

    expect(data.id).toBe('react-patterns')
    expect(paths).toEqual(['collections/react-patterns.md'])

    const raw = await fs.readFile(
      path.join(root, 'collections/react-patterns.md'),
      'utf8',
    )
    expect(raw).not.toContain('updatedAt')
  })

  it('skips the write when an update changes nothing', async () => {
    const root = await makeVault()
    await createCollection({ name: 'React Patterns' })
    commitEverything(root)

    const result = await updateCollection('react-patterns', {
      name: 'React Patterns',
    })

    expect(result.paths).toEqual([])
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('refuses a name that another collection has, in any letter case', async () => {
    const root = await makeVault()
    await createCollection({ name: 'React Patterns' })
    await createCollection({ name: 'DevOps' })

    await expect(
      createCollection({ name: ' react patterns ' }),
    ).rejects.toMatchObject({ code: 'COLLECTION_EXISTS' })
    await expect(
      updateCollection('devops', { name: 'REACT PATTERNS' }),
    ).rejects.toMatchObject({ code: 'COLLECTION_EXISTS' })
    expect((await readVault(root)).collections).toHaveLength(2)
  })

  it('clears a description, and writes nothing when it had none', async () => {
    const root = await makeVault()
    await createCollection({ name: 'DevOps', description: 'Servers' })
    await createCollection({ name: 'Python' })
    commitEverything(root)

    const cleared = await updateCollection('devops', { description: '' })
    const unchanged = await updateCollection('python', { description: '' })

    expect(cleared.data.description).toBeUndefined()
    expect(unchanged.paths).toEqual([])
    const vault = await readVault(root)
    expect(vault.collections.map((entry) => entry.description)).toEqual([
      undefined,
      undefined,
    ])
  })

  it('saves one of two collections of one name created at once', async () => {
    const root = await makeVault()

    const attempts = await Promise.allSettled([
      createCollection({ name: 'DevOps' }),
      createCollection({ name: 'devops' }),
    ])

    expect(attempts.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ])
    expect((await readVault(root)).collections).toHaveLength(1)
  })

  it('edits one of two collections that share a name', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'collections'))
    for (const id of ['devops', 'devops-old']) {
      await fs.writeFile(
        path.join(root, 'collections', `${id}.md`),
        `---\nid: ${id}\nname: DevOps\n---\n`,
      )
    }

    const { data } = await updateCollection('devops', {
      name: 'DevOps',
      description: 'Servers',
    })

    expect(data.description).toBe('Servers')
    await expect(
      updateCollection('devops-old', { name: 'devops' }),
    ).resolves.toMatchObject({ data: { name: 'devops' } })
  })

  it('lets a collection change the letter case of its own name', async () => {
    await makeVault()
    await createCollection({ name: 'Devops' })

    const { data } = await updateCollection('devops', { name: 'DevOps' })

    expect(data).toMatchObject({ id: 'devops', name: 'DevOps' })
  })

  it('drops the collection from every member item when deleted', async () => {
    // Or the items would point to a collection that is gone
    const root = await makeVault()
    await createCollection({ name: 'DevOps' })
    await createItem({
      ...note('Docker networking'),
      collectionIds: ['devops'],
    })
    await createItem({ ...note('Nginx config'), collectionIds: ['devops'] })
    commitEverything(root)

    const { data } = await deleteCollection('devops')

    expect(data.itemsUpdated).toBe(2)

    const vault = await readVault(root)
    expect(vault.collections).toEqual([])
    expect(vault.items.every((item) => item.collectionIds.length === 0)).toBe(
      true,
    )
    expect(vault.errors).toEqual([])
  })

  it('leaves other collections alone when one is deleted', async () => {
    const root = await makeVault()
    const { data } = await createCollection({ name: 'Mine' })
    await createCollection({ name: 'a' })
    await renameByHand(root, 'collections/mine.md', 'collections/[ab].md')
    commitEverything(root)

    await deleteCollection(data.id)

    expect(await fs.readdir(path.join(root, 'collections'))).toEqual(['a.md'])
  })
})
