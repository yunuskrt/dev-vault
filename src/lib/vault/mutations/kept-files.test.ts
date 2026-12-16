import fs from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  createCollection,
  createItem,
  deleteItem,
  setItemFlag,
  updateItem,
} from '@/lib/vault/mutations'
import {
  commitEverything,
  git,
  makeVault,
  note,
  setUpVaults,
} from '@/lib/vault/mutations/test-vault'
import { readVault } from '@/lib/vault/reader'

setUpVaults()

describe('what a save keeps', () => {
  const filePath = async (root: string, id: string): Promise<string> => {
    const vault = await readVault(root)
    return path.join(root, vault.itemPaths.get(id) ?? '')
  }

  const revision = async (root: string, id: string): Promise<string> =>
    (await readVault(root)).itemRevisions.get(id) ?? ''

  // A link with a key and text the app doesn't know, as a user writes them
  const handWrittenLink = async (root: string): Promise<string> => {
    const { data } = await createItem({
      type: 'url',
      title: 'Bridge docs',
      url: 'https://docs.docker.com/network/',
      tags: [],
    })
    const file = await filePath(root, data.id)
    const text = await fs.readFile(file, 'utf8')
    await fs.writeFile(
      file,
      text.replace(/\n---\n/, '\nsource: book\n---\n') + 'My own text\n',
    )
    return data.id
  }

  it('refuses a save when the file changed after the form opened', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    const opened = await revision(root, data.id)

    const file = await filePath(root, data.id)
    const changed = (await fs.readFile(file, 'utf8')) + 'Added elsewhere.\n'
    await fs.writeFile(file, changed)

    const error = await updateItem(data.id, { title: 'Docker DNS' }, opened)
      .then(() => null)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(VaultError)
    expect((error as VaultError).code).toBe('ITEM_CHANGED')
    expect(await fs.readFile(file, 'utf8')).toBe(changed)
  })

  it('saves anyway without a revision, and with one that still matches', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))

    const first = await updateItem(
      data.id,
      { description: 'One' },
      await revision(root, data.id),
    )
    expect(first.data.description).toBe('One')

    const file = await filePath(root, data.id)
    await fs.appendFile(file, 'Added elsewhere.\n')

    const second = await updateItem(data.id, { description: 'Two' })
    expect(second.data.description).toBe('Two')
  })

  it('keeps unknown keys after the known ones on an edit', async () => {
    const root = await makeVault()
    const id = await handWrittenLink(root)

    await updateItem(id, { title: 'Docker bridge docs' })

    const text = await fs.readFile(await filePath(root, id), 'utf8')
    expect(text).toMatch(/updatedAt: .+\nsource: book\n---\n/)
  })

  it('keeps the text below a link on an edit', async () => {
    const root = await makeVault()
    const id = await handWrittenLink(root)

    await updateItem(id, { description: 'The network guide' })

    const text = await fs.readFile(await filePath(root, id), 'utf8')
    expect(text).toMatch(/\n---\n\nMy own text\n$/)
    expect(text).toContain('description: The network guide\n')
  })

  it('keeps unknown keys and the text below a link on a favorite', async () => {
    const root = await makeVault()
    const id = await handWrittenLink(root)

    await setItemFlag(id, 'favorite', true)

    const text = await fs.readFile(await filePath(root, id), 'utf8')
    expect(text).toContain('favorite: true\n')
    expect(text).toMatch(/\nsource: book\n---\n\nMy own text\n$/)
  })

  it('favorites an item changed elsewhere, as a flag has no revision', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    const file = await filePath(root, data.id)
    await fs.appendFile(file, 'Added elsewhere.\n')

    await setItemFlag(data.id, 'favorite', true)

    const text = await fs.readFile(file, 'utf8')
    expect(text).toContain('favorite: true\n')
    expect(text).toContain('Added elsewhere.\n')
  })

  it('removes the description key when it is cleared', async () => {
    const root = await makeVault()
    const { data } = await createItem({
      ...note('Docker networking'),
      description: 'How bridge networks resolve names.',
    })

    await updateItem(data.id, { description: '' })

    const text = await fs.readFile(await filePath(root, data.id), 'utf8')
    expect(text).not.toContain('description')
  })

  it('removes an empty description on a favorite', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    const file = await filePath(root, data.id)
    const text = await fs.readFile(file, 'utf8')
    await fs.writeFile(
      file,
      text.replace('\ntype:', '\ndescription: ""\ntype:'),
    )

    await setItemFlag(data.id, 'favorite', true)

    expect(await fs.readFile(file, 'utf8')).not.toContain('description')
  })

  it('removes the tags key when every tag is cleared', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))

    const result = await updateItem(data.id, { tags: [] })

    const text = await fs.readFile(await filePath(root, data.id), 'utf8')
    expect(result.data.tags).toEqual([])
    expect(text).not.toContain('tags')
  })
})

describe('a file that DevVault could not read is never replaced', () => {
  const MINE = 'My own text, without frontmatter.'

  // Puts it there as the user would, beside DevVault's own files
  const addOwnFile = async (root: string, file: string): Promise<void> => {
    await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true })
    await fs.writeFile(path.join(root, file), MINE)
  }

  const read = (root: string, file: string): Promise<string> =>
    fs.readFile(path.join(root, file), 'utf8')

  it.each(['notes/docker.md', 'notes/Docker.md'])(
    'gives a new item the next name beside %s',
    async (file) => {
      const root = await makeVault()
      await addOwnFile(root, file)

      const { data, paths } = await createItem(note('Docker'))

      expect(paths).toEqual(['notes/docker-2.md'])
      expect(data.id).toBe('docker-2')
      expect(await read(root, file)).toBe(MINE)
    },
  )

  // Windows makes links only in Developer Mode
  it.skipIf(process.platform === 'win32')(
    'leaves the target of a link alone',
    async () => {
      const root = await makeVault()
      await addOwnFile(root, 'notes/mine.txt')
      await fs.symlink('mine.txt', path.join(root, 'notes/docker.md'))

      const { paths } = await createItem(note('Docker'))

      expect(paths).toEqual(['notes/docker-2.md'])
      expect(await read(root, 'notes/mine.txt')).toBe(MINE)
    },
  )

  it('tries the next name when a file appears after the look', async () => {
    const root = await makeVault()
    await addOwnFile(root, 'notes/docker.md')
    const readdir = fs.readdir as (...args: unknown[]) => Promise<unknown>
    const spy = vi
      .spyOn(fs, 'readdir')
      .mockImplementation(((dir: string, ...rest: unknown[]) =>
        dir.endsWith('/notes') && rest.length === 0
          ? Promise.resolve([])
          : readdir(dir, ...rest)) as typeof fs.readdir)

    const { paths } = await createItem(note('Docker'))
    spy.mockRestore()

    expect(paths).toEqual(['notes/docker-2.md'])
    expect(await read(root, 'notes/docker.md')).toBe(MINE)
  })

  it('refuses an item for an asset whose `.md` is there already', async () => {
    // Named after the asset, so there is no next name to try
    const root = await makeVault()
    await addOwnFile(root, 'images/a.png.md')

    await expect(
      createItem({ type: 'image', title: 'A', fileName: 'a.png' }),
    ).rejects.toMatchObject({ code: 'ITEM_EXISTS' })
    expect(await read(root, 'images/a.png.md')).toBe(MINE)
  })

  it('gives a new item the next name beside a conflicted file', async () => {
    const root = await makeVault()
    const { paths } = await createItem(note('Docker'))
    commitEverything(root)
    const file = path.join(root, paths[0])
    const original = await fs.readFile(file, 'utf8')
    const retitled = (side: string) => original.replace(/^title: .*$/m, side)

    git(root, 'checkout', '-b', 'incoming')
    await fs.writeFile(file, retitled('title: theirs'))
    git(root, 'commit', '-am', 'theirs')
    git(root, 'checkout', 'main')
    await fs.writeFile(file, retitled('title: mine'))
    git(root, 'commit', '-am', 'mine')
    expect(() => git(root, 'merge', 'incoming')).toThrow()
    const conflicted = await fs.readFile(file, 'utf8')

    const created = await createItem(note('Docker'))

    expect(created.paths).toEqual(['notes/docker-2.md'])
    expect(await fs.readFile(file, 'utf8')).toBe(conflicted)
    expect(git(root, 'ls-files', '--unmerged')).toContain(paths[0])
  })

  it.each([MINE, '---\nid: other\nname: Other\n---\n'])(
    'gives a new collection the next name, case %#',
    async (text) => {
      const root = await makeVault()
      await fs.mkdir(path.join(root, 'collections'))
      await fs.writeFile(path.join(root, 'collections/Docker.md'), text)

      const { data, paths } = await createCollection({ name: 'Docker' })

      expect(paths).toEqual(['collections/docker-2.md'])
      expect(data.id).toBe('docker-2')
      expect(await read(root, 'collections/Docker.md')).toBe(text)
    },
  )

  it.each(['notes/docker.md', 'collections/docker.md'])(
    'refuses %s while its conflict has no file on disk',
    async (file) => {
      // This side deleted it, so on disk the name looks free
      const root = await makeVault()
      await addOwnFile(root, file)
      commitEverything(root)
      git(root, 'checkout', '-b', 'incoming')
      await fs.writeFile(path.join(root, file), 'Changed over there.')
      git(root, 'commit', '-am', 'theirs')
      git(root, 'checkout', 'main')
      git(root, 'rm', '-q', file)
      git(root, 'commit', '-m', 'mine')
      expect(() => git(root, 'merge', 'incoming')).toThrow()
      await fs.rm(path.join(root, file))

      await expect(
        file.startsWith('notes/')
          ? createItem(note('Docker'))
          : createCollection({ name: 'Docker' }),
      ).rejects.toMatchObject({ code: 'PATH_CONFLICTED' })
      expect(git(root, 'ls-files', '--unmerged')).toContain(file)
    },
  )

  it.each(['tracked', 'untracked', 'without Git'])(
    'moves a renamed item to the next name, %s',
    async (state) => {
      const root = await makeVault({ repo: state !== 'without Git' })
      const { data } = await createItem(note('First'))
      if (state === 'untracked') {
        git(root, 'rm', '-q', '--cached', 'notes/first.md')
      }
      await addOwnFile(root, 'notes/Docker.md')

      const { paths } = await updateItem(data.id, { title: 'Docker' })

      expect(paths).toEqual(['notes/first.md', 'notes/docker-2.md'])
      expect(await read(root, 'notes/Docker.md')).toBe(MINE)
      expect((await fs.readdir(path.join(root, 'notes'))).sort()).toEqual([
        'Docker.md',
        'docker-2.md',
      ])
    },
  )

  it('does not count the item’s own file as taken', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker'))
    git(root, 'mv', 'notes/docker.md', 'notes/temp.md')
    git(root, 'mv', 'notes/temp.md', 'notes/Docker.md')

    await updateItem(data.id, { title: 'Docker!' })

    expect(await fs.readdir(path.join(root, 'notes'))).toEqual(['docker.md'])
  })
})

describe('conflicted paths are never written over', () => {
  // A real merge, so Git itself reports the file as conflicted
  const makeConflict = async (root: string, file: string): Promise<void> => {
    const target = path.join(root, file)
    const original = await fs.readFile(target, 'utf8')

    commitEverything(root, 'before conflict')

    git(root, 'checkout', '-b', 'incoming')
    await fs.writeFile(target, `${original}\nfrom the other computer\n`, 'utf8')
    git(root, 'commit', '-am', 'other computer')

    git(root, 'checkout', 'main')
    await fs.writeFile(target, `${original}\nfrom this computer\n`, 'utf8')
    git(root, 'commit', '-am', 'this computer')

    try {
      git(root, 'merge', 'incoming')
    } catch {
      // Expected — the merge stops on the conflict.
    }
  }

  it('refuses to update an item whose file is conflicted (verification 6)', async () => {
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    await makeConflict(root, created.paths[0])

    await expect(
      updateItem(created.data.id, { title: 'Renamed while conflicted' }),
    ).rejects.toThrow(VaultError)
  })

  it('names the file and says what to do about it', async () => {
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    await makeConflict(root, created.paths[0])

    await expect(
      updateItem(created.data.id, { description: 'edited' }),
    ).rejects.toThrow(/merge conflict/)

    // A path inside the vault is safe to show, and says where to look
    await expect(
      updateItem(created.data.id, { description: 'edited' }),
    ).rejects.toThrow(new RegExp(created.paths[0].replace('.', '\\.')))
  })

  it('says "conflict", not "no longer exists", when the file will not parse', async () => {
    // The item doesn't load here: git-vault-notes.md § Unreadable files
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    const file = created.paths[0]

    commitEverything(root, 'before conflict')

    const target = path.join(root, file)
    const original = await fs.readFile(target, 'utf8')
    // Edit the *title* line, so the markers land inside the frontmatter.
    const retitled = (side: string) =>
      original.replace(/^title: .*$/m, `title: Title from ${side}`)

    git(root, 'checkout', '-b', 'incoming')
    await fs.writeFile(target, retitled('them'), 'utf8')
    git(root, 'commit', '-am', 'other computer')
    git(root, 'checkout', 'main')
    await fs.writeFile(target, retitled('me'), 'utf8')
    git(root, 'commit', '-am', 'this computer')
    try {
      git(root, 'merge', 'incoming')
    } catch {
      // Expected.
    }

    // Proves that the item can't be loaded
    const { items } = await readVault(root)
    expect(items.map((item) => item.id)).not.toContain(created.data.id)

    await expect(
      updateItem(created.data.id, { description: 'edited' }),
    ).rejects.toThrow(/merge conflict/)
    await expect(
      updateItem(created.data.id, { description: 'edited' }),
    ).rejects.not.toThrow(/no longer exists/)
  })

  it('refuses to delete a conflicted item', async () => {
    // Deleting is as much a silent resolution as saving over it.
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    await makeConflict(root, created.paths[0])

    await expect(deleteItem(created.data.id)).rejects.toThrow(VaultError)
    await expect(
      fs.access(path.join(root, created.paths[0])),
    ).resolves.toBeUndefined()
  })

  it('refuses a flag toggle, which goes through the same write', async () => {
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    await makeConflict(root, created.paths[0])

    await expect(
      setItemFlag(created.data.id, 'favorite', true),
    ).rejects.toThrow(VaultError)
  })

  it('still allows editing an item that is not the conflicted one', async () => {
    // Blocking every save would stop all work while a conflict is open
    const root = await makeVault()
    const conflicted = await createItem(note('Docker networking'))
    const bystander = await createItem(note('Mongo indexes'))
    await makeConflict(root, conflicted.paths[0])

    const updated = await updateItem(bystander.data.id, {
      description: 'edited during a conflict',
    })

    expect(updated.data.description).toBe('edited during a conflict')
  })

  it('does not block a no-op save, which writes nothing', async () => {
    // Saving without a change is not a write
    const root = await makeVault()
    const created = await createItem(note('Docker networking'))
    await makeConflict(root, created.paths[0])

    const result = await updateItem(created.data.id, {})

    expect(result.paths).toEqual([])
  })

  it('lets a vault without a repository save normally', async () => {
    // Without Git there can be no conflict
    await makeVault({ repo: false })
    const created = await createItem(note('Docker networking'))

    const updated = await updateItem(created.data.id, { description: 'fine' })

    expect(updated.data.description).toBe('fine')
  })
})
