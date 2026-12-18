import 'server-only'

// The way in for the app. The parts are in `mutations/`

export {
  createAssetItem,
  type NewAssetInput,
} from '@/lib/vault/mutations/assets'
export {
  cancelPendingAutoCommits,
  flushPendingAutoCommits,
} from '@/lib/vault/mutations/auto-commit'
export {
  createCollection,
  deleteCollection,
  updateCollection,
  type NewCollectionInput,
} from '@/lib/vault/mutations/collections'
export { commitAll } from '@/lib/vault/mutations/commit'
export type { MutationResult } from '@/lib/vault/mutations/context'
export {
  createItem,
  createItems,
  deleteItem,
  setItemFlag,
  updateItem,
  type ItemPatch,
  type ItemsOutcome,
  type NewItemInput,
} from '@/lib/vault/mutations/items'
