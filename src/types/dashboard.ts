// Finished strings, so components don't format or look anything up

import type { GitOperation } from '@/lib/git/types'
import type { Collection, Item, ItemTypeId } from '@/types/vault'

export type DashboardStat = {
  id: string
  label: string
  value: number
}

export type ItemCollection = {
  id: string
  name: string
}

export type DashboardItem = Item & {
  // Only the collections that exist, so shorter than `collectionIds`
  collections: ItemCollection[]
  typeLabel: string
  // A path inside the vault, so it is safe to show
  path: string
  // Null when there is no asset, or when its file is missing
  assetUrl: string | null
  // Of the asset, and null with it. Bytes, as a long text isn't loaded
  fileSize: number | null
  sizeLabel: string | null
  createdLabel: string
  updatedLabel: string
  updatedDateLabel: string
  copyText: string
  // A hash of the file when read. A save checks it against the disk
  revision: string
}

// What a page that lists items reads from its address
export type ItemSearchParams = {
  item?: string | string[]
  sort?: string | string[]
  page?: string | string[]
}

export type DashboardCollection = Collection & {
  count: number
  updatedLabel: string
  // Most important first, and empty for an empty collection
  dominantTypes: ItemTypeId[]
}

// Plain data only: these go to client components as props

export type PrimaryNavIcon = 'dashboard' | 'favorites'

export type PrimaryNavEntry = {
  id: string
  label: string
  icon: PrimaryNavIcon
  count: number
  href?: string
}

export type CollectionNavEntry = {
  id: string
  name: string
  color?: string
  count: number
  href: string
}

// Icon and colour come from `ITEM_TYPE_META[id]`
export type TypeNavEntry = {
  id: ItemTypeId
  label: string
  count: number
  href: string
}

export type SidebarNav = {
  primary: PrimaryNavEntry[]
  types: TypeNavEntry[]
  collections: CollectionNavEntry[]
}

// Apart from the nav, so a Git error can't take the nav with it

export type GitPanelIcon =
  | 'synced'
  | 'uncommitted'
  | 'ahead'
  | 'behind'
  | 'diverged'
  | 'conflict'
  // Unlike a conflict, this has to be finished or aborted
  | 'paused'
  | 'local-only'
  | 'no-repo'
  | 'error'

export type GitPanelTone = 'ok' | 'info' | 'warn' | 'danger'

export type GitPanelState = {
  icon: GitPanelIcon
  tone: GitPanelTone
  // Null without a repository
  branch: string | null
  // Short, for the narrow footer: `18 uncommitted`
  summary: string
  // For example `Last commit 4m ago`
  detail: string | null
  // The only text a screen reader gets when the sidebar is collapsed
  description: string
  canSync: boolean
}

export type ConflictEntry = {
  // A path inside the vault, so it is safe to show
  path: string
  // Null when the file can't be read
  title: string | null
  // From the folder, so it is known even when the file can't be read
  type: ItemTypeId | null
}

export type VaultIssue = {
  path: string
  message: string
}

export type VaultAlerts = {
  conflicts: ConflictEntry[]
  // Null after a failed autostash restore, when there is nothing to abort
  operation: GitOperation | null
  issues: VaultIssue[]
}

// For choosing an item's collections: plain data, sorted by name
export type CollectionOption = {
  id: string
  name: string
}
