// Users see the message: no full path, remote address or stack trace
export type VaultErrorCode =
  | 'VAULT_PATH_UNSET'
  | 'VAULT_PATH_INVALID'
  // `DEVVAULT_PATH` wins, so a vault that setup saves would be ignored
  | 'VAULT_PATH_SET_BY_HAND'
  // This computer's own settings file, not the vault's config
  | 'SETTINGS_INVALID'
  // The setup can't make or use a vault there
  | 'FOLDER_REFUSED'
  | 'PATH_ESCAPE'
  | 'CONFIG_INVALID'
  | 'ITEM_NOT_FOUND'
  | 'COLLECTION_NOT_FOUND'
  // Two collections of one name can't be told apart in a list
  | 'COLLECTION_EXISTS'
  | 'ITEM_INVALID'
  // Only for an image or file: `createItem` never picks a new name for it
  | 'ITEM_EXISTS'
  // The file changed since the form opened, so a save would replace that
  | 'ITEM_CHANGED'
  | 'ASSET_NOT_FOUND'
  // Git would never commit the file, so it would stay on this computer
  | 'ASSET_IGNORED'
  | 'UPLOAD_CANCELLED'
  // A save here would silently replace the other computer's version
  | 'PATH_CONFLICTED'
  | 'OPEN_FAILED'
  // No vault in this computer's list has that name or folder
  | 'VAULT_NOT_LISTED'
  // Forgetting the open vault would leave the app with none
  | 'VAULT_OPEN'

// `devvault start` knows it too, to keep Next's log of it out of view
export const VAULT_PATH_UNSET_MESSAGE =
  "DevVault doesn't know where your vault is yet."

export class VaultError extends Error {
  readonly code: VaultErrorCode

  constructor(code: VaultErrorCode, message: string) {
    super(message)
    this.name = 'VaultError'
    this.code = code
  }
}
