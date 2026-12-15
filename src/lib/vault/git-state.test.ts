import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetGitCaches } from '@/lib/git/simple-git-service'
import { getItemGitState } from '@/lib/vault/git-state'
import {
  commitAll,
  createItem,
  deleteItem,
  updateItem,
} from '@/lib/vault/mutations'

const originalVaultPath = process.env.DEVVAULT_PATH
let root: string

const git = (...args: string[]): string =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const initRepository = (): void => {
  git('init', '-b', 'main')
  git('config', 'user.name', 'Vault Tester')
  git('config', 'user.email', 'tester@example.com')
}

const commitEverything = (): void => {
  git('add', '-A')
  git('commit', '-m', 'baseline')
}

const addNote = async (title = 'Docker'): Promise<string> =>
  (await createItem({ type: 'note', title, content: 'Bridge.' })).data.id

const addImage = async (): Promise<string> => {
  await fs.mkdir(path.join(root, 'images'), { recursive: true })
  await fs.writeFile(path.join(root, 'images/plan.png'), 'first')

  const { data } = await createItem({
    type: 'image',
    title: 'Plan',
    fileName: 'plan.png',
  })
  return data.id
}

beforeEach(async () => {
  resetGitCaches()
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-state-'))
  process.env.DEVVAULT_PATH = root
})

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalVaultPath
  await fs.rm(root, { recursive: true, force: true })
})

describe('getItemGitState', () => {
  it('is saved when the last commit has it', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()

    expect(await getItemGitState(id)).toBe('saved')
  })

  it('is changed after an edit in another program', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    await fs.appendFile(path.join(root, `notes/${id}.md`), 'More.\n')

    expect(await getItemGitState(id)).toBe('changed')
  })

  it('is changed after a staged edit', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    await updateItem(id, { content: 'Overlay.' })

    expect(await getItemGitState(id)).toBe('changed')
  })

  it('is changed after a new title renamed the file', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    await updateItem(id, { title: 'Networks' })

    expect(git('status', '--porcelain')).toMatch(/^R/)
    expect(await getItemGitState(id)).toBe('changed')
  })

  it('is new before the first commit', async () => {
    initRepository()

    expect(await getItemGitState(await addNote())).toBe('new')
  })

  it('is new when nobody staged it', async () => {
    initRepository()
    await addNote('Other')
    commitEverything()
    const id = await addNote()
    git('reset', '-q')

    expect(await getItemGitState(id)).toBe('new')
  })

  // `git status` doesn't list it, so it would look saved
  it('is new when Git ignores the file', async () => {
    initRepository()
    await fs.writeFile(path.join(root, '.gitignore'), 'notes/docker.md\n')
    commitEverything()
    const id = await addNote()

    expect(git('status', '--porcelain')).toBe('')
    expect(await getItemGitState(id)).toBe('new')
  })

  // Its edits since then are in no commit, so this warns too much, not less
  it('is new when Git ignores a file that it used to have', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    git('rm', '-q', '--cached', `notes/${id}.md`)
    await fs.writeFile(path.join(root, '.gitignore'), `notes/${id}.md\n`)
    commitEverything()

    expect(git('status', '--porcelain')).toBe('')
    expect(await getItemGitState(id)).toBe('new')
  })

  it('is changed when Git ignores a file that is still committed', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    git('rm', '-q', '--cached', `notes/${id}.md`)
    await fs.writeFile(path.join(root, '.gitignore'), `notes/${id}.md\n`)

    expect(await getItemGitState(id)).toBe('changed')
  })

  // The old commits at this path belong to another item
  it('is new when a deleted item had the same name', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    await deleteItem(id)
    await commitAll()

    expect(await getItemGitState(await addNote())).toBe('new')
  })

  it('is new when Git takes a similar note for a renamed one', async () => {
    initRepository()
    const content = 'A line of a long template.\n'.repeat(30)
    await createItem({ type: 'note', title: 'Old', content })
    commitEverything()
    await deleteItem('old')
    const { data } = await createItem({ type: 'note', title: 'Own', content })

    expect(git('status', '--porcelain')).toMatch(/^R/)
    expect(await getItemGitState(data.id)).toBe('new')
  })

  it('is changed after an edit in a vault inside a repository', async () => {
    initRepository()
    const vault = path.join(root, 'vault')
    await fs.mkdir(vault)
    process.env.DEVVAULT_PATH = vault
    const id = await addNote()
    commitEverything()
    expect(await getItemGitState(id)).toBe('saved')

    await fs.appendFile(path.join(vault, `notes/${id}.md`), 'More.\n')
    expect(await getItemGitState(id)).toBe('changed')
  })

  // Windows does not allow * in a file name
  it.skipIf(process.platform === 'win32')(
    'reads a file name as it is, not as a pattern',
    async () => {
      initRepository()
      const id = await addNote('Star')
      git('mv', `notes/${id}.md`, 'notes/st*.md')
      await addNote('Stone')
      commitEverything()
      await fs.appendFile(path.join(root, 'notes/stone.md'), 'More.\n')

      expect(await getItemGitState(id)).toBe('saved')
    },
  )

  it('finds a file name with Turkish letters', async () => {
    initRepository()
    const id = await addNote()
    git('mv', `notes/${id}.md`, 'notes/öğe şıİ.md')
    commitEverything()
    expect(await getItemGitState(id)).toBe('saved')

    await fs.appendFile(path.join(root, 'notes/öğe şıİ.md'), 'More.\n')
    expect(await getItemGitState(id)).toBe('changed')
  })

  it('is unknown without a repository', async () => {
    expect(await getItemGitState(await addNote())).toBe('unknown')
  })

  it('is unknown when Git fails', async () => {
    initRepository()
    const id = await addNote()
    commitEverything()
    await fs.writeFile(path.join(root, '.git/index'), 'broken')

    expect(await getItemGitState(id)).toBe('unknown')
  })

  it('returns the worse answer of an image and its details', async () => {
    initRepository()
    const id = await addImage()
    git('add', 'images/plan.png.md')
    git('commit', '-m', 'only the details', '--', 'images/plan.png.md')
    expect(await getItemGitState(id)).toBe('new')

    commitEverything()
    expect(await getItemGitState(id)).toBe('saved')

    await fs.writeFile(path.join(root, 'images/plan.png'), 'second')
    expect(await getItemGitState(id)).toBe('changed')
  })

  it('leaves out an image that is gone from the disk', async () => {
    initRepository()
    const id = await addImage()
    await fs.rm(path.join(root, 'images/plan.png'))
    commitEverything()

    expect(await getItemGitState(id)).toBe('saved')
  })

  it('refuses an item that no longer exists', async () => {
    await expect(getItemGitState('gone')).rejects.toThrow(
      'That item no longer exists.',
    )
  })
})
