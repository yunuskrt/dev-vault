import fs from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { GitError } from '@/lib/git/errors'
import {
  commitAll,
  createItem,
  deleteItem,
  updateItem,
} from '@/lib/vault/mutations'
import {
  git,
  makeVault,
  note,
  setUpVaults,
  subjects,
} from '@/lib/vault/mutations/test-vault'

setUpVaults()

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
