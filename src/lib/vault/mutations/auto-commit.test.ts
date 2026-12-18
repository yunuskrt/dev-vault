import fs from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { createItem, flushPendingAutoCommits } from '@/lib/vault/mutations'
import {
  commitEverything,
  git,
  makeVault,
  note,
  setUpVaults,
  subjects,
} from '@/lib/vault/mutations/test-vault'

setUpVaults()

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

  it('commits in the vault it waited in, after another is opened', async () => {
    const first = await makeVault()
    await enableAutoCommit(first)
    await createItem(note('Written in the first'))

    const second = await makeVault()
    await flushPendingAutoCommits()

    expect(subjects(first)).toEqual([
      'Add note: Written in the first',
      'Enable autoCommit',
    ])
    expect(subjects(second)).toEqual([])
  })

  it('commits what waits at once when flushed, and only once', async () => {
    const root = await makeVault()
    await flushPendingAutoCommits()
    expect(subjects(root)).toEqual([])

    await enableAutoCommit(root)
    await createItem(note('Flushed note'))
    await flushPendingAutoCommits()
    await flushPendingAutoCommits()

    expect(subjects(root)).toEqual([
      'Add note: Flushed note',
      'Enable autoCommit',
    ])
  })
})
