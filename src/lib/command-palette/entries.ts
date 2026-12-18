import { collectionHref } from '@/lib/collection-href'
import { foldForSearch, searchCollections } from '@/lib/collection-search'
import type {
  CollectionOption,
  GitPanelState,
  SidebarNav,
} from '@/types/dashboard'
import type { ShownVault } from '@/types/setup'
import type { ItemTypeId } from '@/types/vault'

// No vault imports: the palette in the browser uses this file

const MAX_COLLECTIONS = 5

export type PaletteActionId = 'new-item' | 'new-collection' | 'commit' | 'sync'

type PaletteAction = {
  // Unique in the whole palette, as two items can have the same title
  value: string
  id: PaletteActionId
  label: string
}

export type PaletteCollection = { value: string; label: string; href: string }

export type PalettePageIcon =
  'dashboard' | 'favorites' | 'collections' | 'settings'

export type PalettePage = { value: string; label: string; href: string } & (
  { icon: PalettePageIcon } | { type: ItemTypeId }
)

type PaletteEntries = {
  actions: PaletteAction[]
  collections: PaletteCollection[]
  pages: PalettePage[]
}

const ACTIONS: readonly PaletteAction[] = [
  { value: 'action:new-item', id: 'new-item', label: 'New Item' },
  {
    value: 'action:new-collection',
    id: 'new-collection',
    label: 'New Collection',
  },
  { value: 'action:commit', id: 'commit', label: 'Commit' },
  { value: 'action:sync', id: 'sync', label: 'Sync' },
]

const FIXED_PAGES: readonly PalettePage[] = [
  {
    value: 'page:/',
    label: 'Dashboard',
    href: '/',
    icon: 'dashboard',
  },
  {
    value: 'page:/favorites',
    label: 'Favorites',
    href: '/favorites',
    icon: 'favorites',
  },
  {
    value: 'page:/collections',
    label: 'All Collections',
    href: '/collections',
    icon: 'collections',
  },
  {
    value: 'page:/settings',
    label: 'Settings',
    href: '/settings',
    icon: 'settings',
  },
]

// Encoded, because `cmdk` trims a value and an id can end with a space
export const itemValue = (id: string): string =>
  `item:${encodeURIComponent(id)}`

const toCollection = ({ id, name }: CollectionOption): PaletteCollection => ({
  value: `collection:${encodeURIComponent(id)}`,
  label: name,
  href: collectionHref(id),
})

// Names that start with the query first, or `Go` is lost behind `Algo`
const findCollections = (
  collections: readonly CollectionOption[],
  folded: string,
): CollectionOption[] => {
  const found = searchCollections(collections, folded)
  const isStart = ({ name }: CollectionOption) =>
    foldForSearch(name).startsWith(folded)

  return [
    ...found.filter(isStart),
    ...found.filter((option) => !isStart(option)),
  ].slice(0, MAX_COLLECTIONS)
}

export const findEntries = (
  query: string,
  types: SidebarNav['types'],
  collections: readonly CollectionOption[],
): PaletteEntries => {
  const folded = foldForSearch(query)
  const typePages = types.map(({ id, label, href }) => ({
    value: `page:${href}`,
    label,
    href,
    type: id,
  }))
  const pages = [...FIXED_PAGES, ...typePages]

  if (!folded) return { actions: [...ACTIONS], collections: [], pages }

  const matches = ({ label }: { label: string }) =>
    foldForSearch(label).includes(folded)

  return {
    actions: ACTIONS.filter(matches),
    collections: findCollections(collections, folded).map(toCollection),
    pages: pages.filter(
      (page) =>
        matches(page) ||
        // The label is `Note`, and people type `notes`
        ('type' in page && foldForSearch(`${page.label}s`) === folded),
    ),
  }
}

export const ADD_VAULT_HREF = '/settings?vault=add#vaults'

// `vault` is null for Add a vault
export type PaletteVault = {
  value: string
  label: string
  vault: ShownVault | null
}

const ADD_VAULT: PaletteVault = {
  value: 'vault:add',
  label: 'Add a vault',
  vault: null,
}

// Only vaults that can be opened, so no row runs into a refusal
export const findVaultEntries = (
  query: string,
  vaults: readonly ShownVault[],
  canSwitch: boolean,
): PaletteVault[] => {
  if (!canSwitch) return []

  const folded = foldForSearch(query)
  const rows = [
    ...vaults
      .filter(({ isOpen, state }) => !isOpen && state === 'ready')
      .map((vault) => ({
        value: `vault:${encodeURIComponent(vault.path)}`,
        label: `Open vault: ${vault.name}`,
        vault,
      })),
    ADD_VAULT,
  ]

  return rows.filter(({ label }) => foldForSearch(label).includes(folded))
}

// What a row shows, after the state of the vault
export type PaletteActionRow = PaletteAction & {
  note: string | null
  isDisabled: boolean
  isBusy: boolean
}

type GitWork = {
  git: GitPanelState
  canCommit: boolean
  isCommitting: boolean
  isSyncing: boolean
}

// `3 uncommitted` wouldn't say why Sync is off
const syncBlocker = (git: GitPanelState): string | null => {
  if (git.canSync) return null
  return git.icon === 'uncommitted' ? 'No remote' : git.summary
}

export const toActionRow = (
  action: PaletteAction,
  { git, canCommit, isCommitting, isSyncing }: GitWork,
): PaletteActionRow => {
  const isBusy =
    (action.id === 'commit' && isCommitting) ||
    (action.id === 'sync' && isSyncing)

  if (isBusy) {
    const label = action.id === 'commit' ? 'Committing…' : 'Syncing…'
    return { ...action, label, note: null, isDisabled: true, isBusy }
  }

  switch (action.id) {
    case 'commit':
      return { ...action, note: git.summary, isDisabled: !canCommit, isBusy }
    case 'sync':
      return {
        ...action,
        note: syncBlocker(git),
        isDisabled: !git.canSync,
        isBusy,
      }
    default:
      return { ...action, note: null, isDisabled: false, isBusy }
  }
}
