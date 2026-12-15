import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { GitError } from '@/lib/git/errors'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import {
  cancelPendingAutoCommits,
  commitAll,
  createCollection,
  createItem,
  createItems,
  deleteCollection,
  deleteItem,
  setItemFlag,
  updateCollection,
  updateItem,
} from '@/lib/vault/mutations'
import { readVault } from '@/lib/vault/reader'
import type { NewItemInput } from '@/lib/vault/mutations'

// The vault path is set for real, so finding it is tested as well

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeVault = async (options: { repo?: boolean } = {}): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-mutate-'))
  temporaryDirs.push(root)

  if (options.repo !== false) {
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
  }

  process.env.DEVVAULT_PATH = root
  return root
}

const commitEverything = (root: string, message = 'baseline'): void => {
  git(root, 'add', '-A')
  git(root, 'commit', '-m', message)
}

// `git log` fails without commits, so this returns an empty list then
const subjects = (root: string): string[] => {
  try {
    return git(root, 'log', '--format=%s').trim().split('\n').filter(Boolean)
  } catch {
    return []
  }
}

const note = (title: string): NewItemInput => ({
  type: 'note',
  title,
  content: 'Bridge networks are the default.',
  tags: ['docker'],
})

const originalVaultPath = process.env.DEVVAULT_PATH

beforeEach(() => {
  resetGitCaches()
})

afterEach(async () => {
  cancelPendingAutoCommits()
  process.env.DEVVAULT_PATH = originalVaultPath

  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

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

// Only a file named by hand can look like a pattern to Git
const renameByHand = (root: string, from: string, to: string): Promise<void> =>
  fs.rename(path.join(root, from), path.join(root, to))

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

describe('commitAll', () => {
  it('commits every dirty vault-managed path with the batch message', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await createItem({ ...note('Nginx config'), title: 'Nginx config' })

    const { hash, files } = await commitAll()

    expect(files).toBe(2)
    expect(hash).toMatch(/^[0-9a-f]{7,40}$/)
    expect(git(root, 'log', '-1', '--format=%s').trim()).toBe(
      'Update vault: 2 files',
    )
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('leaves files DevVault did not put there alone (§5.4)', async () => {
    // The repository may hold the user's own files
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await fs.writeFile(path.join(root, 'scratch.txt'), 'mine', 'utf8')
    await fs.mkdir(path.join(root, 'vendor'), { recursive: true })
    await fs.writeFile(path.join(root, 'vendor/thing.md'), 'theirs', 'utf8')

    const { files } = await commitAll()

    expect(files).toBe(1)
    expect(
      git(root, 'status', '--porcelain', '-u').trim().split('\n').sort(),
    ).toEqual(['?? scratch.txt', '?? vendor/thing.md'])
  })

  it('commits a hand-edited file, not only its own writes', async () => {
    // The sidebar counts these, so Commit has to include them
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await commitAll()

    await fs.appendFile(
      path.join(root, 'notes/docker-networking.md'),
      '\nHand-edited.\n',
      'utf8',
    )

    const { files } = await commitAll()

    expect(files).toBe(1)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  })

  it('commits a deletion', async () => {
    // `git add` fails on these: git-vault-notes.md § Staging and renames
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    await commitAll()

    await deleteItem(data.id)
    const { files } = await commitAll()

    expect(files).toBe(1)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
    expect(subjects(root)[0]).toBe('Update vault: 1 file')
    // And it really is gone from the committed tree, not merely from disk.
    expect(git(root, 'ls-files').trim()).toBe('')
  })

  it('commits a mix of additions, edits and deletions together', async () => {
    const root = await makeVault()
    const keep = await createItem(note('Kept note'))
    const doomed = await createItem(note('Doomed note'))
    await commitAll()

    await updateItem(keep.data.id, { description: 'Edited.' })
    await deleteItem(doomed.data.id)
    await createItem(note('Brand new note'))

    const { files } = await commitAll()

    expect(files).toBe(3)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
    expect(git(root, 'ls-files').trim().split('\n').sort()).toEqual([
      'notes/brand-new-note.md',
      'notes/kept-note.md',
    ])
  })

  it('commits a rename', async () => {
    // `git mv` also stages ahead of time, and the source path is gone.
    const root = await makeVault()
    const { data } = await createItem(note('Docker networking'))
    await commitAll()

    await updateItem(data.id, { title: 'Docker DNS' })
    const { files } = await commitAll()

    // Git reports a rename as one line, and the user moved one item
    expect(files).toBe(1)
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
    expect(git(root, 'ls-files').trim()).toBe('notes/docker-dns.md')
  })

  it('reports nothing to commit rather than making an empty commit', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))
    await commitAll()

    const error = await commitAll().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(GitError)
    expect((error as GitError).code).toBe('NOTHING_TO_COMMIT')
    expect(subjects(root)).toHaveLength(1)
  })

  it('explains itself in a vault with no repository', async () => {
    await makeVault({ repo: false })
    await createItem(note('Docker networking'))

    const error = await commitAll().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(GitError)
    expect((error as GitError).code).toBe('NOT_A_REPOSITORY')
    expect((error as GitError).message).toContain('git init')
  })

  it('accepts an explicit message for the CLI to pass', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))

    await commitAll('Add note: Docker networking')

    expect(git(root, 'log', '-1', '--format=%s').trim()).toBe(
      'Add note: Docker networking',
    )
  })
})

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

const contents = async (root: string): Promise<Record<string, string>> => {
  const entries = await fs.readdir(root, {
    recursive: true,
    withFileTypes: true,
  })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => !file.includes(`${path.sep}.git${path.sep}`))

  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [file, await fs.readFile(file, 'utf8')]),
    ),
  )
}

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

describe('autoCommit', () => {
  const enableAutoCommit = async (root: string): Promise<void> => {
    await fs.mkdir(path.join(root, '.devvault'), { recursive: true })
    await fs.writeFile(
      path.join(root, '.devvault/config.json'),
      JSON.stringify({
        schemaVersion: 1,
        name: 'test',
        autoCommit: true,
        defaultBranch: 'main',
      }),
      'utf8',
    )
    // Committed first, so the config isn't counted below
    commitEverything(root, 'Enable autoCommit')
  }

  it('is off by default, leaving changes uncommitted', async () => {
    const root = await makeVault()
    await createItem(note('Docker networking'))

    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(subjects(root)).toEqual([])
    expect(git(root, 'status', '--porcelain').trim()).not.toBe('')
  })

  it('turns a burst of edits into one commit, not five (verification item 8)', async () => {
    // Real time: fake timers wouldn't show that one commit comes out
    const root = await makeVault()
    await enableAutoCommit(root)

    for (let index = 0; index < 5; index += 1) {
      await createItem(note(`Burst note ${index}`))
    }

    // Nothing new yet — the burst is still inside the debounce window.
    expect(subjects(root)).toEqual(['Enable autoCommit'])

    await new Promise((resolve) => setTimeout(resolve, 7_000))

    // One commit for five edits, which is the whole point of the debounce.
    expect(subjects(root)).toEqual([
      'Update vault: 5 files',
      'Enable autoCommit',
    ])
    expect(git(root, 'status', '--porcelain').trim()).toBe('')
  }, 20_000)

  it('keeps the specific message when only one edit happened', async () => {
    const root = await makeVault()
    await enableAutoCommit(root)

    await createItem(note('Docker networking'))
    await new Promise((resolve) => setTimeout(resolve, 7_000))

    expect(subjects(root)).toEqual([
      'Add note: Docker networking',
      'Enable autoCommit',
    ])
  }, 20_000)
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
