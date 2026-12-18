export type FolderUse = 'create' | 'connect' | 'clone'

// A folder that the setup accepts for the use it was checked for
export type FolderCheck = { isVault: boolean; isRepository: boolean }

// What Settings shows about the open vault. Paths start with `~` at home
export type VaultInfo = {
  folder: string
  source: 'setup' | 'env'
  // The vault that setup saved, which `DEVVAULT_PATH` wins over
  savedFolder: string | null
  // The address has any login removed
  git:
    | { kind: 'not-a-repository' }
    | { kind: 'no-remote' }
    | {
        kind: 'remote'
        address: string
        // Commits of another computer that aren't in the vault yet
        behind: number
        // The remote that Sync uses once this one is removed
        next: string | null
      }
    // Such as Git missing: the rest of Settings still shows
    | { kind: 'unreadable'; message: string }
}

// A vault of this computer's list. The folder starts with `~` at home
export type ShownVault = {
  path: string
  name: string
  isOpen: boolean
  state: 'ready' | 'missing' | 'not-a-vault'
}

// Which vault a page shows: the key changes when another one opens
export type OpenVaultInfo = { name: string; key: string }
