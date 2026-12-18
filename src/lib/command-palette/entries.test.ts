import { describe, expect, it } from 'vitest'

import {
  findEntries,
  findVaultEntries,
  itemValue,
  toActionRow,
  type PaletteActionId,
} from '@/lib/command-palette/entries'
import { ITEM_TYPE_IDS, ITEM_TYPE_META } from '@/lib/item-types'
import type { GitPanelState } from '@/types/dashboard'
import type { ShownVault } from '@/types/setup'

const types = ITEM_TYPE_IDS.map((id) => ({
  id,
  label: ITEM_TYPE_META[id].label,
  count: 0,
  href: `/items/${id}`,
}))

const option = (name: string, id = name.toLowerCase()) => ({ id, name })

const find = (query: string, names: string[] = []) => {
  const { actions, collections, pages } = findEntries(
    query,
    types,
    names.map((name) => option(name)),
  )
  const labels = (rows: { label: string }[]) => rows.map(({ label }) => label)

  return {
    actions: labels(actions),
    collections: labels(collections),
    pages: labels(pages),
  }
}

describe('findEntries', () => {
  it.each(['', '   '])('gives every action and page for "%s"', (query) => {
    expect(find(query, ['React'])).toEqual({
      actions: ['New Item', 'New Collection', 'Commit', 'Sync'],
      collections: [],
      pages: [
        'Dashboard',
        'Favorites',
        'All Collections',
        'Settings',
        'Snippet',
        'Prompt',
        'Note',
        'Command',
        'File',
        'Image',
        'URL',
      ],
    })
  })

  it('finds by a part of the name, in all three groups', () => {
    expect(find('coll', ['Collected', 'React'])).toEqual({
      actions: ['New Collection'],
      collections: ['Collected'],
      pages: ['All Collections'],
    })
  })

  it.each(['COMMIT', ' commit ', 'commıt'])('finds Commit with "%s"', (q) => {
    expect(find(q).actions).toEqual(['Commit'])
  })

  it('finds a Turkish name without its letters, and with them', () => {
    expect(find('gorev', ['Görevler']).collections).toEqual(['Görevler'])
    expect(find('IŞIK', ['Işık']).collections).toEqual(['Işık'])
  })

  it('finds a type by its plural', () => {
    expect(find('notes').pages).toEqual(['Note'])
    expect(find('URLs').pages).toEqual(['URL'])
  })

  // Every type has an `s` in its plural, so only the whole word counts
  it('does not find every type for one letter of the plural', () => {
    expect(find('s').pages).not.toContain('Note')
  })

  it('gives at most 5 collections', () => {
    const names = ['Go 1', 'Go 2', 'Go 3', 'Go 4', 'Go 5', 'Go 6']

    expect(find('go', names).collections).toEqual(names.slice(0, 5))
  })

  it('puts names that start with the query before the others', () => {
    const names = ['Algo', 'Cargo', 'Django', 'Ergo', 'Forgo', 'Go', 'Gong']

    expect(find('go', names).collections).toEqual([
      'Go',
      'Gong',
      'Algo',
      'Cargo',
      'Django',
    ])
  })

  it('finds nothing without an error', () => {
    expect(find('zzz', ['React'])).toEqual({
      actions: [],
      collections: [],
      pages: [],
    })
  })

  it('links a collection with an odd id to its page', () => {
    const { collections } = findEntries('odd', [], [option('Odd', 'a b/c ')])

    expect(collections[0]).toEqual({
      value: 'collection:a%20b%2Fc%20',
      label: 'Odd',
      href: '/collections/a%20b%2Fc%20',
    })
  })

  it('never gives two rows the same value', () => {
    const { actions, pages } = findEntries('', types, [])
    const { collections } = findEntries('note', types, [
      option('Note', 'note'),
      option('Note', 'note '),
    ])
    const values = [...actions, ...pages, ...collections].map((r) => r.value)

    expect(values).toHaveLength(17)
    expect(new Set([...values, itemValue('note')]).size).toBe(18)
  })
})

// `cmdk` trims the value of a row, and then the two would be the same
it('itemValue keeps a space at the end apart', () => {
  expect(itemValue('a ').trim()).not.toBe(itemValue('a').trim())
})

describe('toActionRow', () => {
  const row = (
    id: PaletteActionId,
    git: Partial<GitPanelState>,
    work: Partial<Omit<Parameters<typeof toActionRow>[1], 'git'>> = {},
  ) => {
    const { label, note, isDisabled, isBusy } = toActionRow(
      { value: id, id, label: 'Name' },
      {
        git: {
          icon: 'local-only',
          tone: 'info',
          branch: 'main',
          summary: 'Local only',
          detail: null,
          description: '',
          canSync: false,
          ...git,
        },
        canCommit: false,
        isCommitting: false,
        isSyncing: false,
        ...work,
      },
    )
    return { label, note, isDisabled, isBusy }
  }

  it('never greys out the two actions that open a form', () => {
    const open = { label: 'Name', note: null, isDisabled: false, isBusy: false }
    const work = { isCommitting: true, isSyncing: true }

    expect(row('new-item', {}, work)).toEqual(open)
    expect(row('new-collection', {}, work)).toEqual(open)
  })

  it('greys out Commit without changes, and says what the state is', () => {
    expect(row('commit', { summary: 'Synced' })).toEqual({
      label: 'Name',
      note: 'Synced',
      isDisabled: true,
      isBusy: false,
    })
  })

  it('offers Commit with the number of changes', () => {
    const git = { icon: 'uncommitted', summary: '3 uncommitted' } as const

    expect(row('commit', git, { canCommit: true })).toMatchObject({
      note: '3 uncommitted',
      isDisabled: false,
    })
  })

  it('offers Sync only when the vault can sync', () => {
    expect(row('sync', { canSync: true })).toMatchObject({
      note: null,
      isDisabled: false,
    })
    expect(row('sync', {})).toMatchObject({
      note: 'Local only',
      isDisabled: true,
    })
  })

  // The state is about the changes then, not about the remote
  it('names the missing remote when there are changes to commit', () => {
    const git = { icon: 'uncommitted', summary: '3 uncommitted' } as const

    expect(row('sync', git, { canCommit: true }).note).toBe('No remote')
  })

  it('makes only the action that is running busy', () => {
    const work = { canCommit: true, isCommitting: true }

    expect(row('commit', { canSync: true }, work)).toEqual({
      label: 'Committing…',
      note: null,
      isDisabled: true,
      isBusy: true,
    })
    expect(row('sync', { canSync: true }, work).isBusy).toBe(false)
    expect(row('sync', { canSync: true }, { isSyncing: true })).toEqual({
      label: 'Syncing…',
      note: null,
      isDisabled: true,
      isBusy: true,
    })
  })
})

describe('findVaultEntries', () => {
  const vault = (name: string, more: Partial<ShownVault> = {}): ShownVault => ({
    path: `~/${name}`,
    name,
    isOpen: false,
    state: 'ready',
    ...more,
  })
  const vaults = [
    vault('work', { isOpen: true }),
    vault('play'),
    vault('gone', { state: 'missing' }),
    vault('old', { state: 'not-a-vault' }),
  ]
  const labels = (query: string, canSwitch = true) =>
    findVaultEntries(query, vaults, canSwitch).map(({ label }) => label)

  it('offers the other vaults that open, and Add a vault', () => {
    expect(labels('')).toEqual(['Open vault: play', 'Add a vault'])
  })

  it('finds a vault by its name or by the words of a row', () => {
    expect(labels('PLAY')).toEqual(['Open vault: play'])
    expect(labels('vault')).toEqual(['Open vault: play', 'Add a vault'])
    expect(labels('add')).toEqual(['Add a vault'])
  })

  it('offers nothing while DEVVAULT_PATH chooses the vault', () => {
    expect(labels('', false)).toEqual([])
  })

  it('keeps two vaults of one name apart by their folders', () => {
    const twins = [vault('a', { path: '~/x/a' }), vault('a', { path: '~/y/a' })]
    const values = findVaultEntries('', twins, true).map(({ value }) => value)

    expect(new Set(values).size).toBe(3)
  })
})
