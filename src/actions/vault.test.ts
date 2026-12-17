import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mocked because it throws outside a request, and to check its scope
const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock('next/cache', () => ({ revalidatePath }))

const {
  abortMerge,
  checkItemGitState,
  commitChanges,
  completeMerge,
  createCollection,
  createItem,
  createItems,
  deleteItem,
  openInEditor,
  resolveConflict,
  syncVault,
  toggleFavorite,
  togglePinned,
  updateItem,
} = await import('@/actions/vault')
const { resetGitCaches } = await import('@/lib/git/simple-git-service')
const { readVault } = await import('@/lib/vault/reader')

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeVault = async (options: { repo?: boolean } = {}): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-actions-'))
  temporaryDirs.push(root)

  if (options.repo !== false) {
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
  }

  process.env.DEVVAULT_PATH = root
  return root
}

const originalVaultPath = process.env.DEVVAULT_PATH

beforeEach(() => {
  resetGitCaches()
  revalidatePath.mockClear()
})

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalVaultPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('the action contract', () => {
  it('returns { success: true, data } and revalidates layout-scoped', async () => {
    const root = await makeVault()

    const result = await createItem({
      type: 'note',
      title: 'Docker networking',
      content: 'Bridge networks.',
    })

    expect(result.success).toBe(true)
    expect(result.data?.id).toBe('docker-networking')
    expect((await readVault(root)).items).toHaveLength(1)

    // Page scope would leave the sidebar with an old count
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('returns { success: false, error } rather than throwing', async () => {
    await makeVault()

    const result = await createItem({ type: 'note', title: '   ' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('A title is required.')
    expect(result.data).toBeUndefined()
  })

  it('saves a list item by item, a bad one failing alone', async () => {
    const root = await makeVault()

    const result = await createItems([
      { type: 'note', title: 'One' },
      { type: 'note', title: '   ' },
      { type: 'snippet', title: 'Two', language: 'ts', content: 'x' },
    ])

    expect(result.data?.map((outcome) => outcome.success)).toEqual([
      true,
      false,
      true,
    ])
    expect(result.data?.[1]).toEqual({
      success: false,
      error: 'A title is required.',
    })
    expect(
      result.data?.map((outcome) => outcome.success && outcome.data.title),
    ).toEqual(['One', false, 'Two'])
    expect((await readVault(root)).items).toHaveLength(2)
    expect(revalidatePath).toHaveBeenCalledTimes(1)
  })

  it('refuses an empty list, or one over the limit of an import', async () => {
    await makeVault()

    expect((await createItems([])).success).toBe(false)
    const many = Array.from({ length: 51 }, () => ({
      type: 'note',
      title: 'x',
    }))
    expect((await createItems(many)).success).toBe(false)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('does not revalidate when the mutation failed', async () => {
    await makeVault()

    await createItem({ type: 'nonsense', title: 'x' })

    expect(revalidatePath).not.toHaveBeenCalled()
  })

  // A refresh would redraw the page behind the open dialog
  it('answers what a delete would lose without revalidating', async () => {
    await makeVault()
    const { data } = await createItem({ type: 'note', title: 'Docker' })
    revalidatePath.mockClear()

    expect(await checkItemGitState({ id: data?.id })).toEqual({
      success: true,
      data: { state: 'new' },
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('validation at the boundary', () => {
  it('rejects an unknown item type', async () => {
    await makeVault()
    const result = await createItem({ type: 'spreadsheet', title: 'x' })
    expect(result.success).toBe(false)
  })

  it('rejects a malformed URL before it reaches the disk', async () => {
    const root = await makeVault()

    const result = await createItem({
      type: 'url',
      title: 'Bad link',
      url: 'not a url',
    })

    expect(result.success).toBe(false)
    expect(result.error).toBe('That is not a valid URL.')
    expect((await readVault(root)).items).toEqual([])
  })

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'ftp://example.com'])(
    'refuses %s as an address when creating and updating',
    async (url) => {
      // The form checks this too, but a request can skip the form
      const root = await makeVault()
      await createItem({ type: 'url', title: 'Docs', url: 'https://a.com' })

      const created = await createItem({ type: 'url', title: 'Bad', url })
      const updated = await updateItem({ id: 'docs', url })

      const message = 'The address must start with http:// or https://.'
      expect(created).toEqual({ success: false, error: message })
      expect(updated).toEqual({ success: false, error: message })

      const { items } = await readVault(root)
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ id: 'docs', url: 'https://a.com' })
    },
  )

  it('accepts http and https addresses', async () => {
    await makeVault()

    const created = await createItem({
      type: 'url',
      title: 'Local',
      url: 'http://localhost:3000',
    })
    const updated = await updateItem({
      id: 'local',
      url: 'https://example.com',
    })

    expect(created.success).toBe(true)
    expect(updated.data).toMatchObject({ url: 'https://example.com' })
  })

  it('rejects input that is not an object at all', async () => {
    // The type is no guarantee: arguments come over the network
    await makeVault()

    for (const hostile of [null, undefined, 'string', 42, []]) {
      expect((await createItem(hostile)).success).toBe(false)
    }
  })

  it('requires a boolean for a flag rather than coercing', async () => {
    await makeVault()
    await createItem({ type: 'note', title: 'A note', content: 'x' })

    expect((await toggleFavorite({ id: 'a-note', value: 'yes' })).success).toBe(
      false,
    )
    expect((await toggleFavorite({ id: 'a-note', value: true })).success).toBe(
      true,
    )
  })

  it('sets the flag each toggle action names, and only that one', async () => {
    // They differ in one argument, and no type would catch a mix-up
    const root = await makeVault()
    await createItem({ type: 'note', title: 'A note', content: 'x' })

    const favorited = await toggleFavorite({ id: 'a-note', value: true })
    expect(favorited.data).toMatchObject({ favorite: true, pinned: false })

    const pinned = await togglePinned({ id: 'a-note', value: true })
    expect(pinned.data).toMatchObject({ favorite: true, pinned: true })

    const unpinned = await togglePinned({ id: 'a-note', value: false })
    expect(unpinned.data).toMatchObject({ favorite: true, pinned: false })

    // And it is on disk, not just in the returned object.
    const stored = (await readVault(root)).items[0]
    expect(stored).toMatchObject({ favorite: true, pinned: false })
  })

  it('trims free text', async () => {
    await makeVault()

    const result = await createCollection({ name: '  React Patterns  ' })

    expect(result.data?.name).toBe('React Patterns')
  })
})

describe('error mapping', () => {
  it('passes through a VaultError message, which is written for a user', async () => {
    await makeVault()

    const result = await updateItem({ id: 'does-not-exist', title: 'x' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('That item no longer exists.')
  })

  it('says when a collection of that name exists', async () => {
    await makeVault()
    await createCollection({ name: 'React Patterns' })

    const result = await createCollection({ name: 'react patterns' })

    expect(result).toEqual({
      success: false,
      error: 'A collection with that name already exists.',
    })
    expect(revalidatePath).toHaveBeenCalledTimes(1)
  })

  it('passes through a GitError message', async () => {
    await makeVault({ repo: false })

    const result = await commitChanges({})

    expect(result.success).toBe(false)
    expect(result.error).toContain('git init')
  })

  it('names no absolute path when the vault is misconfigured', async () => {
    const root = await makeVault()
    process.env.DEVVAULT_PATH = path.join(root, 'no', 'such', 'place')

    const result = await deleteItem({ id: 'whatever' })

    expect(result.success).toBe(false)
    // Our own error, so the message is written for the user
    expect(result.error).toContain('directory that does not exist')
    expect(result.error).not.toContain(root)
    expect(result.error).not.toContain(os.tmpdir())
  })

  // Windows ignores chmod, so nothing fails
  it.skipIf(process.platform === 'win32')(
    'replaces an unexpected error rather than passing it through',
    async () => {
      // Node's message for this holds the full path, which must not get out
      const root = await makeVault()
      await fs.chmod(root, 0o000)

      try {
        const result = await deleteItem({ id: 'whatever' })

        expect(result.success).toBe(false)
        expect(result.error).toBe(
          'Something went wrong saving to your vault. Check the server log for details.',
        )
        expect(result.error).not.toContain(root)
        expect(result.error).not.toContain('EACCES')
        // No stack frame — `\n    at …` is what one looks like.
        expect(result.error).not.toMatch(/\n\s*at /)
        expect(result.error).not.toMatch(/\.ts:\d+/)
      } finally {
        // Restore, or the afterEach cleanup cannot remove the directory.
        await fs.chmod(root, 0o755)
      }
    },
  )
})

describe('commitChanges', () => {
  it('commits and reports how many files went in', async () => {
    const root = await makeVault()
    await createItem({ type: 'note', title: 'One', content: 'a' })
    await createItem({ type: 'note', title: 'Two', content: 'b' })

    const result = await commitChanges({})

    expect(result.success).toBe(true)
    expect(result.data?.files).toBe(2)
    expect(git(root, 'log', '-1', '--format=%s').trim()).toBe(
      'Update vault: 2 files',
    )
  })

  it('defaults its input, since the sidebar button sends nothing', async () => {
    await makeVault()
    await createItem({ type: 'note', title: 'One', content: 'a' })

    expect((await commitChanges()).success).toBe(true)
  })

  it('reports having nothing to commit as an ordinary failure', async () => {
    await makeVault()

    const result = await commitChanges({})

    expect(result.success).toBe(false)
    expect(result.error).toContain('nothing to commit')
  })
})

describe('syncVault', () => {
  // A vault with a bare remote and one pushed commit
  const makeSyncedVault = async (): Promise<{
    root: string
    remote: string
  }> => {
    const root = await makeVault()
    const remote = path.join(root, '..', `${path.basename(root)}-remote.git`)
    temporaryDirs.push(remote)

    git(root, 'init', '--bare', '-b', 'main', remote)
    await fs.writeFile(path.join(root, 'seed.md'), 'x\n', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'first')
    git(root, 'remote', 'add', 'origin', remote)
    git(root, 'push', '-u', 'origin', 'main')

    return { root, remote }
  }

  it('returns the outcome as data and revalidates layout-scoped', async () => {
    await makeSyncedVault()

    const result = await syncVault({})

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ kind: 'up-to-date' })
    // A pull changes the item files, so every page has to read again
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('defaults its input, since the sidebar button sends nothing', async () => {
    await makeSyncedVault()

    expect((await syncVault()).success).toBe(true)
  })

  it('revalidates after a pull, which changed the items on disk', async () => {
    const { root, remote } = await makeSyncedVault()
    // A second clone standing in for the other computer.
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-other-'))
    temporaryDirs.push(other)
    git(other, 'clone', remote, other)
    git(other, 'config', 'user.name', 'Other')
    git(other, 'config', 'user.email', 'other@example.com')
    await fs.mkdir(path.join(other, 'notes'), { recursive: true })
    await fs.writeFile(path.join(other, 'notes/pulled.md'), 'y\n', 'utf8')
    git(other, 'add', '-A')
    git(other, 'commit', '-m', 'from elsewhere')
    git(other, 'push')

    const result = await syncVault({})

    expect(result.data).toEqual({ kind: 'pulled', commits: 1 })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
    // The file really arrived, so the revalidation has something to show.
    await expect(
      fs.access(path.join(root, 'notes/pulled.md')),
    ).resolves.toBeUndefined()
  })

  it('revalidates when the push failed after the fetch', async () => {
    const { root } = await makeSyncedVault()
    git(root, 'remote', 'set-url', '--push', 'origin', `${root}-gone.git`)
    git(root, 'commit', '--allow-empty', '-m', 'mine')

    const result = await syncVault({})

    expect(result.success).toBe(false)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('treats a conflict as data, not as an error', async () => {
    // As an error, it would show a toast and never the paused state
    const { root, remote } = await makeSyncedVault()
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-other-'))
    temporaryDirs.push(other)
    git(other, 'clone', remote, other)
    git(other, 'config', 'user.name', 'Other')
    git(other, 'config', 'user.email', 'other@example.com')
    await fs.writeFile(path.join(other, 'seed.md'), 'theirs\n', 'utf8')
    git(other, 'commit', '-am', 'their edit')
    git(other, 'push')
    // The same file, edited here too, so the replay cannot apply.
    await fs.writeFile(path.join(root, 'seed.md'), 'mine\n', 'utf8')
    git(root, 'commit', '-am', 'my edit')

    const result = await syncVault({})

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ kind: 'conflict', paths: ['seed.md'] })
    // The working tree changed, so the app still has to re-read.
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('treats a missing remote as data, not as an error', async () => {
    // A state to report, not an error
    await makeVault()
    await fs.writeFile(
      path.join(process.env.DEVVAULT_PATH as string, 'a.md'),
      'x\n',
      'utf8',
    )
    git(process.env.DEVVAULT_PATH as string, 'add', '-A')
    git(process.env.DEVVAULT_PATH as string, 'commit', '-m', 'first')

    const result = await syncVault({})

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ kind: 'no-remote' })
  })

  it('reports a vault that is not a repository as an ordinary failure', async () => {
    // No check in the action makes this message, so test it here
    await makeVault({ repo: false })

    const result = await syncVault({})

    expect(result.success).toBe(false)
    expect(result.error).toContain('git init')
  })

  it('never lets a credential in the remote URL reach the caller', async () => {
    // Git prints the remote's address, which can hold a token
    const root = await makeVault()
    await fs.writeFile(path.join(root, 'a.md'), 'x\n', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'first')
    git(
      root,
      'remote',
      'add',
      'origin',
      'https://ghp_actionlayersecret@nonexistent-host.invalid/u/v.git',
    )

    const result = await syncVault({})

    expect(result.success).toBe(false)
    expect(result.error).toBe(
      'Could not reach the remote. Check your connection and the remote URL. The repository may have been deleted, renamed or moved.',
    )
    expect(result.error).not.toContain('ghp_actionlayersecret')
    expect(result.error).not.toContain('nonexistent-host')
  })
})

describe('conflict actions', () => {
  // Makes a real conflict and returns the file's path in the vault
  const conflictAnItem = async (root: string): Promise<string> => {
    const created = await createItem({
      type: 'note',
      title: 'Shared note',
      content: 'base\n',
    })
    if (!created.success) throw new Error('fixture failed to create an item')

    const file = 'notes/shared-note.md'
    const target = path.join(root, file)
    const original = await fs.readFile(target, 'utf8')

    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'baseline')

    git(root, 'checkout', '-b', 'incoming')
    await fs.writeFile(target, `${original}\nfrom the other computer\n`, 'utf8')
    git(root, 'commit', '-am', 'other computer')

    git(root, 'checkout', 'main')
    await fs.writeFile(target, `${original}\nfrom this computer\n`, 'utf8')
    git(root, 'commit', '-am', 'this computer')

    try {
      git(root, 'merge', 'incoming')
    } catch {
      // Expected — the merge stops.
    }

    return file
  }

  it('resolves to the requested side and reports what is left', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)

    const result = await resolveConflict({ path: file, side: 'mine' })

    expect(result).toEqual({ success: true, data: { remaining: 0 } })
    // Read the file, never trust the label.
    expect(await fs.readFile(path.join(root, file), 'utf8')).toContain(
      'from this computer',
    )
  })

  it('counts down as each file is resolved (verification 4)', async () => {
    // Two files, because with one a `remaining` of always 0 would pass
    const root = await makeVault()

    for (const title of ['First note', 'Second note']) {
      const created = await createItem({
        type: 'note',
        title,
        content: 'base\n',
      })
      expect(created.success).toBe(true)
    }

    const files = ['notes/first-note.md', 'notes/second-note.md']
    const originals = await Promise.all(
      files.map((file) => fs.readFile(path.join(root, file), 'utf8')),
    )

    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'baseline')

    git(root, 'checkout', '-b', 'incoming')
    await Promise.all(
      files.map((file, index) =>
        fs.writeFile(
          path.join(root, file),
          `${originals[index]}\nremote\n`,
          'utf8',
        ),
      ),
    )
    git(root, 'commit', '-am', 'other computer')

    git(root, 'checkout', 'main')
    await Promise.all(
      files.map((file, index) =>
        fs.writeFile(
          path.join(root, file),
          `${originals[index]}\nlocal\n`,
          'utf8',
        ),
      ),
    )
    git(root, 'commit', '-am', 'this computer')

    try {
      git(root, 'merge', 'incoming')
    } catch {
      // Expected.
    }

    const first = await resolveConflict({ path: files[0], side: 'mine' })
    expect(first).toEqual({ success: true, data: { remaining: 1 } })

    const second = await resolveConflict({ path: files[1], side: 'theirs' })
    expect(second).toEqual({ success: true, data: { remaining: 0 } })
  })

  it('resolves to the other side just as literally', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)

    await resolveConflict({ path: file, side: 'theirs' })

    expect(await fs.readFile(path.join(root, file), 'utf8')).toContain(
      'from the other computer',
    )
  })

  it('revalidates layout-scoped so the panel and the dialog both refresh', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)
    revalidatePath.mockClear()

    await resolveConflict({ path: file, side: 'mine' })

    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('refuses a file that is no longer in conflict, and refreshes the list', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)
    await resolveConflict({ path: file, side: 'mine' })
    revalidatePath.mockClear()

    // As from a second tab that still shows the conflict
    const result = await resolveConflict({ path: file, side: 'theirs' })

    expect(result.success).toBe(false)
    expect(result.error).toMatch(/no longer in conflict/)
    expect(await fs.readFile(path.join(root, file), 'utf8')).toContain(
      'from this computer',
    )
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('rejects a side that is not one of the two', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)

    // 'ours' is Git's word. Only the Git layer may turn a side into a flag
    const result = await resolveConflict({ path: file, side: 'ours' })

    expect(result.success).toBe(false)
  })

  it('rejects a path that would be read as a flag', async () => {
    await makeVault()

    const result = await resolveConflict({ path: '--force', side: 'mine' })

    expect(result).toEqual({
      success: false,
      error: 'That is not a valid vault path.',
    })
  })

  it('refuses to complete while anything is still conflicted', async () => {
    const root = await makeVault()
    await conflictAnItem(root)

    const result = await completeMerge({})

    expect(result.success).toBe(false)
    expect(result.error).toMatch(/still in conflict/)
  })

  it('completes the merge once everything is resolved', async () => {
    const root = await makeVault()
    const file = await conflictAnItem(root)

    await resolveConflict({ path: file, side: 'mine' })
    const result = await completeMerge({})

    expect(result).toEqual({
      success: true,
      data: { kind: 'continued', operation: 'merge' },
    })
  })

  it('reports the next conflict as a result, and refreshes the list', async () => {
    const root = await makeVault()
    const files = ['notes/first.md', 'notes/second.md']
    const writeBoth = (text: string) =>
      Promise.all(
        files.map((file) => fs.writeFile(path.join(root, file), text, 'utf8')),
      )
    await fs.mkdir(path.join(root, 'notes'))
    await writeBoth('base\n')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'baseline')
    git(root, 'checkout', '-b', 'incoming')
    await writeBoth('other computer\n')
    git(root, 'commit', '-am', 'other computer')
    git(root, 'checkout', 'main')
    for (const file of files) {
      await fs.writeFile(path.join(root, file), 'this computer\n', 'utf8')
      git(root, 'commit', '-am', file)
    }
    expect(() => git(root, 'rebase', 'incoming')).toThrow()
    await resolveConflict({ path: files[0], side: 'mine' })
    revalidatePath.mockClear()

    expect(await completeMerge({})).toEqual({
      success: true,
      data: { kind: 'conflict', operation: 'rebase' },
    })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('aborts and reports which operation it undid', async () => {
    const root = await makeVault()
    await conflictAnItem(root)

    const result = await abortMerge({})

    expect(result).toEqual({ success: true, data: { operation: 'merge' } })
  })

  it('reports honestly when there was nothing to abort', async () => {
    await makeVault()

    expect(await abortMerge({})).toEqual({
      success: true,
      data: { operation: null },
    })
  })
})

describe('openInEditor', () => {
  it('refuses a path that escapes the vault, even when the target exists', async () => {
    // The target must exist, or a missing file would hide a broken check
    const root = await makeVault()
    const outside = path.join(path.dirname(root), 'outside-the-vault.txt')
    await fs.writeFile(outside, 'secret\n', 'utf8')

    try {
      const escape = `../${path.basename(outside)}`
      expect(await fs.readFile(outside, 'utf8')).toBe('secret\n')

      const result = await openInEditor({ path: escape })

      expect(result.success).toBe(false)
      expect(result.error).not.toContain(root)
    } finally {
      await fs.rm(outside, { force: true })
    }
  })

  it('reports a missing file without leaking the absolute path', async () => {
    const root = await makeVault()

    const result = await openInEditor({ path: 'notes/absent.md' })

    expect(result.success).toBe(false)
    expect(result.error).not.toContain(root)
    expect(result.error).toContain('notes/absent.md')
  })

  it('rejects a path that would be read as a flag', async () => {
    await makeVault()

    expect(await openInEditor({ path: '-a' })).toEqual({
      success: false,
      error: 'That is not a valid vault path.',
    })
  })
})
