import fs from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  createCollection,
  createItem,
  createItems,
  deleteItem,
  setItemFlag,
  updateItem,
  type NewItemInput,
} from '@/lib/vault/mutations'
import {
  commitEverything,
  git,
  makeVault,
  note,
  renameByHand,
  setUpVaults,
} from '@/lib/vault/mutations/test-vault'
import { readVault } from '@/lib/vault/reader'

setUpVaults()

describe('createItems', () => {
  it('gives files of one title their own id, all from one read', async () => {
    const root = await makeVault()

    const outcomes = await createItems([note('Docker'), note('Docker')])

    expect(
      outcomes.map((outcome) => 'item' in outcome && outcome.item.id),
    ).toEqual(['docker', 'docker-2'])
    const { items, errors } = await readVault(root)
    expect(errors).toEqual([])
    expect(items).toHaveLength(2)
  })

  it('gives two images of one title their own id', async () => {
    await makeVault()
    const image = (fileName: string): NewItemInput => ({
      type: 'image',
      title: 'Diagram',
      fileName,
    })

    const outcomes = await createItems([image('a.png'), image('b.png')])

    expect(
      outcomes.map((outcome) => 'item' in outcome && outcome.item.id),
    ).toEqual(['diagram', 'diagram-2'])
  })

  it('never takes the name of a file it could not read', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'notes'))
    await fs.writeFile(path.join(root, 'notes', 'docker.md'), '---\n: [\n')

    const [outcome] = await createItems([note('Docker')])

    expect(outcome && 'item' in outcome && outcome.item.id).toBe('docker-2')
    expect(
      await fs.readFile(path.join(root, 'notes', 'docker.md'), 'utf8'),
    ).toBe('---\n: [\n')
  })

  it('fails one item alone and saves the rest, in order', async () => {
    await makeVault()
    const image: NewItemInput = {
      type: 'image',
      title: 'Diagram',
      fileName: 'diagram.png',
    }

    const outcomes = await createItems([note('A'), image, image, note('B')])

    expect(outcomes.map((outcome) => 'item' in outcome)).toEqual([
      true,
      true,
      false,
      true,
    ])
    const failed = outcomes[2]
    expect(failed && 'error' in failed && failed.error).toBeInstanceOf(
      VaultError,
    )
  })

  it('stages every file it saved', async () => {
    const root = await makeVault()

    await createItems([note('A'), note('B')])

    expect(
      git(root, 'diff', '--cached', '--name-only').trim().split('\n'),
    ).toEqual(['notes/a.md', 'notes/b.md'])
  })
})

describe('createItem', () => {
  it('gives items created at the same moment their own id and file', async () => {
    const root = await makeVault()

    const results = await Promise.all(
      Array.from({ length: 5 }, () => createItem(note('Docker'))),
    )

    expect(new Set(results.map(({ data }) => data.id)).size).toBe(5)
    const { items, errors } = await readVault(root)
    expect(errors).toEqual([])
    expect(items).toHaveLength(5)
  })

  it('writes each of the seven types where readVault finds it again', async () => {
    const root = await makeVault()

    const inputs: NewItemInput[] = [
      {
        type: 'snippet',
        title: 'Use debounce',
        content: 'const x = 1',
        language: 'ts',
      },
      {
        type: 'command',
        title: 'Prune docker',
        content: 'docker system prune',
        language: 'bash',
      },
      { type: 'prompt', title: 'Code review', content: 'Review this diff.' },
      { type: 'note', title: 'Docker networking', content: 'Bridge networks.' },
      { type: 'url', title: 'React docs', url: 'https://react.dev' },
      { type: 'image', title: 'Architecture', fileName: 'diagram.png' },
      { type: 'file', title: 'Config', fileName: 'tsconfig.json' },
    ]

    const created = []
    for (const input of inputs) created.push(await createItem(input))

    const vault = await readVault(root)

    expect(vault.errors).toEqual([])
    expect(vault.items).toHaveLength(7)

    for (const { data } of created) {
      expect(vault.items.find((item) => item.id === data.id)).toEqual(data)
    }

    // One folder for each type. `url` goes to `links/`
    expect([...vault.itemPaths.values()].sort()).toEqual([
      'commands/prune-docker.md',
      'files/tsconfig.json.md',
      'images/diagram.png.md',
      'links/react-docs.md',
      'notes/docker-networking.md',
      'prompts/code-review.md',
      'snippets/use-debounce.md',
    ])
  })

  it('derives the id from the title and appends -2 on collision (§3.2)', async () => {
    await makeVault()

    const first = await createItem(note('Docker networking'))
    const second = await createItem(note('Docker networking'))
    const third = await createItem(note('Docker networking'))

    expect(first.data.id).toBe('docker-networking')
    expect(second.data.id).toBe('docker-networking-2')
    expect(third.data.id).toBe('docker-networking-3')
    expect(second.paths).toEqual(['notes/docker-networking-2.md'])
  })

  it('refuses a second binary item claiming the same file, without hanging', async () => {
    // Once an endless loop: context/docs/code-notes.md § Slugs
    await makeVault()

    const first = await createItem({
      type: 'image',
      title: 'Architecture',
      fileName: 'diagram.png',
    })
    expect(first.data.id).toBe('architecture')

    const error = await createItem({
      // A different title, so the *id* is free — only the path is taken.
      type: 'image',
      title: 'Something else entirely',
      fileName: 'diagram.png',
    }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(VaultError)
    expect((error as VaultError).code).toBe('ITEM_EXISTS')
    expect((error as VaultError).message).toContain('diagram.png')
  }, 10_000)

  it('still suffixes the id when two binary items share a title', async () => {
    // The id still gets a number, even though the path can't
    const root = await makeVault()

    const first = await createItem({
      type: 'image',
      title: 'Diagram',
      fileName: 'one.png',
    })
    const second = await createItem({
      type: 'image',
      title: 'Diagram',
      fileName: 'two.png',
    })

    expect(first.data.id).toBe('diagram')
    expect(second.data.id).toBe('diagram-2')
    expect((await readVault(root)).errors).toEqual([])
  }, 10_000)

  it('refuses an item that could not be read back', async () => {
    // Without this check it would be saved and then fail to load
    await makeVault()

    const error = await createItem({
      type: 'snippet',
      title: 'Broken',
      content: 'x',
    }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(VaultError)
    expect((error as VaultError).code).toBe('ITEM_INVALID')
    expect((error as VaultError).message).toContain('language')
  })

  it('stages the file it wrote', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))

    expect(git(root, 'status', '--porcelain').trim()).toBe(
      'A  notes/docker-networking.md',
    )
  })

  it('works in a vault that is not a Git repository', async () => {
    const root = await makeVault({ repo: false })

    const { data } = await createItem(note('Docker networking'))

    expect(data.id).toBe('docker-networking')
    expect((await readVault(root)).items).toHaveLength(1)
  })
})

describe('updateItem', () => {
  it('produces no diff when nothing changed (verification item 2)', async () => {
    // A rewrite would show the user a change they didn't make
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    commitEverything(root)

    const result = await updateItem(data.id, { title: data.title })

    expect(git(root, 'diff').trim()).toBe('')
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
    expect(result.paths).toEqual([])
    expect(result.data.updatedAt).toBe(data.updatedAt)
  })

  it('bumps updatedAt only when something actually changed', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    commitEverything(root)

    const result = await updateItem(data.id, {
      description: 'How bridge networks resolve names.',
    })

    expect(result.data.updatedAt).not.toBe(data.updatedAt)
    expect(result.data.description).toBe('How bridge networks resolve names.')
    expect(git(root, 'diff', '--cached', '--name-only').trim()).toBe(
      'notes/docker-networking.md',
    )
  })

  it('renames the file via git mv on a title edit, keeping the id (§3.2)', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    commitEverything(root)

    const result = await updateItem(data.id, { title: 'Docker DNS' })

    // The id never changes, but the path may
    expect(result.data.id).toBe('docker-networking')
    expect(result.data.title).toBe('Docker DNS')

    const vault = await readVault(root)
    expect(vault.itemPaths.get('docker-networking')).toBe('notes/docker-dns.md')
    expect(vault.errors).toEqual([])

    // Recorded as a rename, so `log --follow` keeps the item's history.
    expect(git(root, 'status', '--porcelain').trim()).toContain(
      'notes/docker-networking.md -> notes/docker-dns.md',
    )
  })

  it('keeps collection membership working across a rename', async () => {
    // A link by path would break with every new title
    const root = await makeVault()
    await createCollection({ name: 'DevOps' })
    const { data } = await createItem({
      ...note('Docker networking'),
      collectionIds: ['devops'],
    })
    commitEverything(root)

    await updateItem(data.id, { title: 'Docker DNS' })

    const vault = await readVault(root)
    const moved = vault.items.find((item) => item.id === 'docker-networking')
    expect(moved?.collectionIds).toEqual(['devops'])
  })

  it('renames without Git when the vault is not a repository', async () => {
    const root = await makeVault({ repo: false })
    const { data } = await createItem(note('Docker networking'))

    await updateItem(data.id, { title: 'Docker DNS' })

    const vault = await readVault(root)
    expect(vault.itemPaths.get('docker-networking')).toBe('notes/docker-dns.md')
  })

  it('reports a missing item rather than creating one', async () => {
    await makeVault()

    const error = await updateItem('nope', { title: 'x' }).catch(
      (e: unknown) => e,
    )

    expect(error).toBeInstanceOf(VaultError)
    expect((error as VaultError).code).toBe('ITEM_NOT_FOUND')
  })
})

describe('setItemFlag', () => {
  it('sets the value it was given rather than flipping what it read', async () => {
    // So a double click ends on the value the user asked for
    await makeVault()
    const { data } = await createItem(note('Docker networking'))

    const on = await setItemFlag(data.id, 'favorite', true)
    expect(on.data.favorite).toBe(true)

    const again = await setItemFlag(data.id, 'favorite', true)
    expect(again.data.favorite).toBe(true)

    const off = await setItemFlag(data.id, 'pinned', false)
    expect(off.data.pinned).toBe(false)
  })

  // Named by hand, so the name doesn't match the title
  const writeHandNamed = async (root: string) => {
    const file = path.join(root, 'notes/my-own-name.md')
    const text = [
      '---',
      'id: dns',
      'title: Docker DNS',
      'type: note',
      'createdAt: 2026-08-01T12:00:00Z',
      'updatedAt: 2026-08-02T12:00:00Z',
      '---',
      '',
      'Bridge networks.',
      '',
    ].join('\n')
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, text)
    commitEverything(root)
  }

  it.each(['favorite', 'pinned'] as const)(
    'adds only the %s line, and keeps the date and the file name',
    async (flag) => {
      const root = await makeVault()
      await writeHandNamed(root)

      const result = await setItemFlag('dns', flag, true)

      expect(result.paths).toEqual(['notes/my-own-name.md'])
      expect(result.data.updatedAt).toBe('2026-08-02T12:00:00Z')

      const changed = git(root, 'diff', '--cached', '-U0')
        .split('\n')
        .filter((line) => /^[+-](?![+-])/.test(line))
      expect(changed).toEqual([`+${flag}: true`])
    },
  )

  it('still counts an edit that comes with a flag', async () => {
    const root = await makeVault()
    await writeHandNamed(root)

    const result = await updateItem('dns', { favorite: true, title: 'DNS' })

    expect(result.data.updatedAt).not.toBe('2026-08-02T12:00:00Z')
    expect(result.paths).toEqual(['notes/my-own-name.md', 'notes/dns.md'])
  })

  it('keeps the file name when only the content changes', async () => {
    const root = await makeVault()
    await writeHandNamed(root)

    const result = await updateItem('dns', { content: 'New text.' })

    expect(result.data.updatedAt).not.toBe('2026-08-02T12:00:00Z')
    expect(result.paths).toEqual(['notes/my-own-name.md'])
  })
})

describe('deleteItem', () => {
  it('removes the file and drops it from the vault', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    commitEverything(root)

    const result = await deleteItem(data.id)

    expect(result.paths).toEqual(['notes/docker-networking.md'])
    expect((await readVault(root)).items).toEqual([])
    expect(git(root, 'status', '--porcelain').trim()).toBe(
      'D  notes/docker-networking.md',
    )
  })

  it('removes a binary item’s asset alongside its sidecar (§3.5)', async () => {
    // Leaving the asset behind would orphan a file nothing references.
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'images'), { recursive: true })
    await fs.writeFile(path.join(root, 'images/diagram.png'), 'binary')

    const { data } = await createItem({
      type: 'image',
      title: 'Architecture',
      fileName: 'diagram.png',
    })
    commitEverything(root)

    const result = await deleteItem(data.id)

    expect(result.paths).toEqual([
      'images/diagram.png.md',
      'images/diagram.png',
    ])
    expect(
      await fs
        .access(path.join(root, 'images/diagram.png'))
        .catch(() => 'gone'),
    ).toBe('gone')
  })

  it('leaves files alone that the name matches as a pattern', async () => {
    const root = await makeVault()
    const { data } = await createItem(note('Mine'))
    await createItem(note('a'))
    await renameByHand(root, 'notes/mine.md', 'notes/[ab].md')
    commitEverything(root)

    await deleteItem(data.id)

    expect(await fs.readdir(path.join(root, 'notes'))).toEqual(['a.md'])
    expect(git(root, 'status', '--porcelain').trim()).toBe('D  notes/[ab].md')
  })

  it('does the same when Git has never seen the file', async () => {
    const root = await makeVault()
    await createItem(note('a'))
    commitEverything(root)
    const { data } = await createItem(note('Mine'))
    git(root, 'reset', '-q')
    await renameByHand(root, 'notes/mine.md', 'notes/[ab].md')

    await deleteItem(data.id)

    expect(await fs.readdir(path.join(root, 'notes'))).toEqual(['a.md'])
    expect(git(root, 'status', '--porcelain')).toBe('')
  })

  it('does the same for an image and its sidecar', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'images'), { recursive: true })
    await fs.writeFile(path.join(root, 'images/[ab].png'), 'mine')
    await fs.writeFile(path.join(root, 'images/a.png'), 'other')
    await createItem({ type: 'image', title: 'Other', fileName: 'a.png' })
    const { data } = await createItem({
      type: 'image',
      title: 'Mine',
      fileName: '[ab].png',
    })
    commitEverything(root)

    await deleteItem(data.id)

    expect((await fs.readdir(path.join(root, 'images'))).sort()).toEqual([
      'a.png',
      'a.png.md',
    ])
  })

  it('deletes an item created but never committed', async () => {
    // `git rm` can handle this one without the fallback
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))

    await deleteItem(data.id)

    expect((await readVault(root)).items).toEqual([])
  })

  it('stages the tracked half of a mixed batch (§5.4)', async () => {
    // One call for both would fail: git-vault-notes.md § Staging and renames
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'images'), { recursive: true })
    await fs.writeFile(path.join(root, 'images/diagram.png'), 'binary')

    const { data } = await createItem({
      type: 'image',
      title: 'Architecture',
      fileName: 'diagram.png',
    })
    // The sidecar is committed; the asset never is.
    git(root, 'add', 'images/diagram.png.md')
    git(root, 'commit', '-m', 'sidecar only')

    await deleteItem(data.id)

    // Staged deletion, not a bare working-tree one.
    expect(git(root, 'status', '--porcelain', '-u').trim()).toBe(
      'D  images/diagram.png.md',
    )
    expect(
      await fs
        .access(path.join(root, 'images/diagram.png'))
        .catch(() => 'gone'),
    ).toBe('gone')
  })

  it('deletes a file Git has never seen, via the filesystem fallback', async () => {
    // A file the user added by hand, which `git rm` refuses
    const root = await makeVault()

    await fs.mkdir(path.join(root, 'notes'), { recursive: true })
    await fs.writeFile(
      path.join(root, 'notes/hand-written.md'),
      [
        '---',
        'id: hand-written',
        'title: Hand written',
        'type: note',
        'createdAt: 2026-08-01T12:00:00Z',
        'updatedAt: 2026-08-01T12:00:00Z',
        '---',
        '',
        'Written in an editor, never staged.',
        '',
      ].join('\n'),
      'utf8',
    )

    // Precondition: Git genuinely does not know about it.
    expect(git(root, 'status', '--porcelain', '-u').trim()).toBe(
      '?? notes/hand-written.md',
    )

    await deleteItem('hand-written')

    expect((await readVault(root)).items).toEqual([])
    expect(
      await fs
        .access(path.join(root, 'notes/hand-written.md'))
        .catch(() => 'gone'),
    ).toBe('gone')
  })
})
