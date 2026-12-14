import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { seedVault } from '@scripts/seed-vault'
import { resetGitCaches } from '@/lib/git/simple-git-service'
import { loadVaultAlerts } from '@/lib/vault-alerts'

// Real conflicts, because what Git leaves in the file is the question

const temporaryDirs: string[] = []
const originalPath = process.env.DEVVAULT_PATH

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-alerts-'))
  temporaryDirs.push(root)

  await seedVault(root)
  git(root, 'init', '-b', 'main')
  git(root, 'config', 'user.name', 'Vault Tester')
  git(root, 'config', 'user.email', 'tester@example.com')
  git(root, 'add', '-A')
  git(root, 'commit', '-m', 'seed')

  process.env.DEVVAULT_PATH = root
  return root
}

// `edit` decides where the markers land: in the body or the frontmatter
const conflict = async (
  root: string,
  file: string,
  edit: (original: string, side: 'theirs' | 'mine') => string,
): Promise<void> => {
  const target = path.join(root, file)
  const original = await fs.readFile(target, 'utf8')

  git(root, 'checkout', '-b', 'incoming')
  await fs.writeFile(target, edit(original, 'theirs'), 'utf8')
  git(root, 'commit', '-am', 'other computer')

  git(root, 'checkout', 'main')
  await fs.writeFile(target, edit(original, 'mine'), 'utf8')
  git(root, 'commit', '-am', 'this computer')

  try {
    git(root, 'merge', 'incoming')
  } catch {
    // Expected — the merge stops on the conflict.
  }
}

// Leaves the frontmatter readable
const inBody = (original: string, side: 'theirs' | 'mine'): string =>
  `${original}\n\nA line from the ${side === 'mine' ? 'local' : 'remote'} side.\n`

// Puts the markers into the frontmatter, so the file can't be read
const inFrontmatter = (original: string, side: 'theirs' | 'mine'): string =>
  original.replace(/^title: .*$/m, `title: Title from ${side}`)

beforeEach(() => {
  resetGitCaches()
})

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('loadVaultAlerts — conflicts', () => {
  it('reports nothing at all for a healthy vault', async () => {
    await makeVault()

    expect(await loadVaultAlerts()).toEqual({
      conflicts: [],
      operation: null,
      issues: [],
    })
  })

  it('names the item by title when the file still parses (verification 1)', async () => {
    // The file can still be read, so the title comes from it
    const root = await makeVault()
    await conflict(root, 'notes/docker-networking-notes.md', inBody)

    const { conflicts, operation } = await loadVaultAlerts()

    expect(operation).toBe('merge')
    expect(conflicts).toEqual([
      {
        path: 'notes/docker-networking-notes.md',
        title: 'Docker networking notes',
        type: 'note',
      },
    ])
  })

  it('recovers the title from the index when the file no longer parses', async () => {
    // The file can't be read, so the title comes from Git's copy of our side
    const root = await makeVault()
    await conflict(root, 'notes/docker-networking-notes.md', inFrontmatter)

    const { conflicts } = await loadVaultAlerts()

    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].path).toBe('notes/docker-networking-notes.md')
    expect(conflicts[0].title).toBe('Title from mine')
    expect(conflicts[0].type).toBe('note')
  })

  it('falls back to the path rather than crashing on an unreadable file', async () => {
    // Here neither side can be read
    const root = await makeVault()
    const file = 'notes/junk.md'

    await fs.writeFile(path.join(root, file), 'not an item\n', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'junk')
    await conflict(root, file, inBody)

    const { conflicts } = await loadVaultAlerts()

    expect(conflicts).toEqual([{ path: file, title: null, type: 'note' }])
  })

  it('still resolves the type from the directory when the title is lost', async () => {
    // The type comes from the folder, so the row keeps its icon
    const root = await makeVault()
    const file = 'snippets/junk.md'

    await fs.writeFile(path.join(root, file), 'garbage\n', 'utf8')
    git(root, 'add', '-A')
    git(root, 'commit', '-m', 'junk')
    await conflict(root, file, inBody)

    const { conflicts } = await loadVaultAlerts()

    expect(conflicts[0].type).toBe('snippet')
  })

  it('still reports the operation once the last file is resolved', async () => {
    // The rebase is still paused, and Abort is drawn from this field
    const root = await makeVault()
    await conflict(root, 'notes/docker-networking-notes.md', inBody)

    git(root, 'checkout', '--ours', '--', 'notes/docker-networking-notes.md')
    git(root, 'add', 'notes/docker-networking-notes.md')

    const alerts = await loadVaultAlerts()

    expect(alerts.conflicts).toEqual([])
    expect(alerts.operation).toBe('merge')
  })

  it('lists every conflicted file (verification 4)', async () => {
    const root = await makeVault()
    const target = (file: string) => path.join(root, file)
    const one = 'notes/docker-networking-notes.md'
    const two = 'prompts/code-review-assistant.md'

    const [oneOriginal, twoOriginal] = await Promise.all([
      fs.readFile(target(one), 'utf8'),
      fs.readFile(target(two), 'utf8'),
    ])

    git(root, 'checkout', '-b', 'incoming')
    await fs.writeFile(target(one), `${oneOriginal}\nremote one\n`, 'utf8')
    await fs.writeFile(target(two), `${twoOriginal}\nremote two\n`, 'utf8')
    git(root, 'commit', '-am', 'other computer')

    git(root, 'checkout', 'main')
    await fs.writeFile(target(one), `${oneOriginal}\nlocal one\n`, 'utf8')
    await fs.writeFile(target(two), `${twoOriginal}\nlocal two\n`, 'utf8')
    git(root, 'commit', '-am', 'this computer')

    try {
      git(root, 'merge', 'incoming')
    } catch {
      // Expected.
    }

    const { conflicts } = await loadVaultAlerts()

    expect(conflicts.map((entry) => entry.path).sort()).toEqual(
      [one, two].sort(),
    )
  })

  it('reports no conflicts when the vault is not a repository', async () => {
    // A vault without Git can have broken files too
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-alerts-'))
    temporaryDirs.push(root)
    await seedVault(root)
    process.env.DEVVAULT_PATH = root

    await fs.writeFile(
      path.join(root, 'notes/mongodb-index-strategy.md'),
      '---\nid: [unclosed\n---\n\nbody\n',
      'utf8',
    )

    const alerts = await loadVaultAlerts()

    expect(alerts.conflicts).toEqual([])
    expect(alerts.operation).toBeNull()
    expect(alerts.issues).toHaveLength(1)
    expect(alerts.issues[0].path).toBe('notes/mongodb-index-strategy.md')
  })
})

describe('loadVaultAlerts — vault issues (verification 7 and 8)', () => {
  it('surfaces files that could not be read, with actionable messages', async () => {
    const root = await makeVault()

    // Two different failures: one structural, one a YAML syntax error.
    await fs.writeFile(
      path.join(root, 'notes/docker-networking-notes.md'),
      '---\nid: broken-one\ntitle: Still here\n---\n\nbody\n',
      'utf8',
    )
    await fs.writeFile(
      path.join(root, 'notes/mongodb-index-strategy.md'),
      '---\nid: [unclosed\n---\n\nbody\n',
      'utf8',
    )

    const { issues } = await loadVaultAlerts()

    expect(issues).toHaveLength(2)
    expect(issues.map((issue) => issue.path).sort()).toEqual([
      'notes/docker-networking-notes.md',
      'notes/mongodb-index-strategy.md',
    ])

    // A sentence for the user, not Zod's own list
    const structural = issues.find((issue) => issue.path.includes('docker'))
    expect(structural?.message).toMatch(/type/)
    expect(structural?.message).not.toMatch(/ZodError|invalid_type/)
  })

  it('never leaks an absolute path in a message', async () => {
    const root = await makeVault()
    await fs.writeFile(
      path.join(root, 'notes/mongodb-index-strategy.md'),
      '---\nid: [unclosed\n---\n\nbody\n',
      'utf8',
    )

    const { issues } = await loadVaultAlerts()

    for (const issue of issues) {
      expect(issue.message).not.toContain(root)
      expect(issue.path).not.toContain(root)
    }
  })

  it('drops the count as files are fixed, with no restart (verification 8)', async () => {
    const root = await makeVault()
    const broken = path.join(root, 'notes/mongodb-index-strategy.md')
    const original = await fs.readFile(broken, 'utf8')

    await fs.writeFile(broken, '---\nid: [unclosed\n---\n\nbody\n', 'utf8')
    expect((await loadVaultAlerts()).issues).toHaveLength(1)

    await fs.writeFile(broken, original, 'utf8')
    expect((await loadVaultAlerts()).issues).toHaveLength(0)
  })

  it('keeps loading every other item (verification 7)', async () => {
    const root = await makeVault()
    await fs.writeFile(
      path.join(root, 'notes/mongodb-index-strategy.md'),
      '---\nid: [unclosed\n---\n\nbody\n',
      'utf8',
    )

    const { loadVault } = await import('@/lib/vault')
    const { items, errors } = await loadVault()

    expect(errors).toHaveLength(1)
    expect(items).toHaveLength(11)
  })
})
