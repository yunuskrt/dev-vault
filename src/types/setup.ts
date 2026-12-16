export type FolderUse = 'create' | 'connect' | 'clone'

// A folder that the setup accepts for the use it was checked for
export type FolderCheck = { isVault: boolean; isRepository: boolean }
