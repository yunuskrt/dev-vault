'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { VaultError } from '@/lib/errors'
import {
  createItemSchema,
  firstIssue,
  updateItemSchema,
} from '@/lib/item-input'
import { GitError, describeForLog } from '@/lib/git/errors'
import { collectionFieldsSchema } from '@/lib/collection-input'
import { MAX_IMPORT_FILES } from '@/lib/import-files'
import { createGitService } from '@/lib/git/simple-git-service'
import type {
  ContinueOutcome,
  GitOperation,
  SyncOutcome,
} from '@/lib/git/types'
import { resolveVaultPath } from '@/lib/vault/config'
import { getItemGitState } from '@/lib/vault/git-state'
import { openInDefaultApp } from '@/lib/vault/open-external'
import {
  commitAll,
  createCollection as createCollectionMutation,
  createItem as createItemMutation,
  createItems as createItemsMutation,
  deleteCollection as deleteCollectionMutation,
  deleteItem as deleteItemMutation,
  setItemFlag,
  updateCollection as updateCollectionMutation,
  updateItem as updateItemMutation,
} from '@/lib/vault/mutations'
import type { ItemGitState } from '@/types/items'
import type { Collection, Item } from '@/types/vault'

// Input is checked here, and no path or Git text reaches the browser

// Only for an error the browser answers in its own way
export type ActionErrorCode = 'ITEM_CHANGED'

export type ActionResult<T> =
  | { success: true; data: T; error?: never; code?: never }
  | { success: false; error: string; code?: ActionErrorCode; data?: never }

const idSchema = z.object({ id: z.string().min(1) })

const flagSchema = z.object({ id: z.string().min(1), value: z.boolean() })

const createCollectionSchema = collectionFieldsSchema

const updateCollectionSchema = collectionFieldsSchema.partial().extend({
  id: z.string().min(1),
})

const commitSchema = z.object({
  message: z.string().trim().min(1).max(500).optional(),
})

// Empty: the repository decides what Sync does, never the browser
const syncSchema = z.object({})

// Untrusted. `resolveInVault` is the real check, this one is earlier
const vaultPath = z
  .string()
  .min(1)
  .max(1_000)
  .refine((value) => !value.startsWith('-'), {
    // Git would read a path that starts with `-` as an option
    message: 'That is not a valid vault path.',
  })

const resolveConflictSchema = z.object({
  path: vaultPath,
  side: z.enum(['mine', 'theirs']),
})

const pathSchema = z.object({ path: vaultPath })

type Failure = { success: false; error: string; code?: ActionErrorCode }

// Only our own errors are safe to show. The rest may hold a path
const toFailure = (error: unknown, context: string): Failure => {
  if (error instanceof VaultError && error.code === 'ITEM_CHANGED') {
    return { success: false, error: error.message, code: error.code }
  }

  if (error instanceof VaultError || error instanceof GitError) {
    return { success: false, error: error.message }
  }

  console.error(`[devvault] ${context} failed: ${describeForLog(error)}`)
  return {
    success: false,
    error:
      'Something went wrong saving to your vault. Check the server log for details.',
  }
}

// Layout scope, or the sidebar keeps its old count of changes
const revalidateVault = (): void => {
  revalidatePath('/', 'layout')
}

const readAction = async <Input, Output>(
  context: string,
  schema: z.ZodType<Input>,
  input: unknown,
  run: (parsed: Input) => Promise<Output>,
): Promise<ActionResult<Output>> => {
  const parsed = schema.safeParse(input)

  if (!parsed.success) {
    return { success: false, error: firstIssue(parsed.error) }
  }

  try {
    return { success: true, data: await run(parsed.data) }
  } catch (error) {
    return toFailure(error, context)
  }
}

const action = async <Input, Output>(
  context: string,
  schema: z.ZodType<Input>,
  input: unknown,
  run: (parsed: Input) => Promise<Output>,
): Promise<ActionResult<Output>> => {
  const result = await readAction(context, schema, input, run)
  if (result.success) revalidateVault()

  return result
}

// --- Items ---

export const createItem = async (input: unknown): Promise<ActionResult<Item>> =>
  action('createItem', createItemSchema, input, async (parsed) => {
    const { data } = await createItemMutation(parsed)
    return data
  })

export type CreateOutcome =
  { success: true; data: Item } | { success: false; error: string }

const createItemsSchema = z.array(z.unknown()).min(1).max(MAX_IMPORT_FILES)

// For an import. One bad item fails alone, and the rest are saved
export const createItems = async (
  input: unknown,
): Promise<ActionResult<CreateOutcome[]>> => {
  const list = createItemsSchema.safeParse(input)
  if (!list.success) return { success: false, error: firstIssue(list.error) }

  const parsed = list.data.map((entry) => createItemSchema.safeParse(entry))
  const valid = parsed.flatMap((entry) => (entry.success ? [entry.data] : []))

  try {
    const saved = valid.length > 0 ? await createItemsMutation(valid) : []
    let next = 0

    const outcomes = parsed.map((entry): CreateOutcome => {
      if (!entry.success) {
        return { success: false, error: firstIssue(entry.error) }
      }

      const outcome = saved[next++]
      if (outcome && 'item' in outcome) {
        return { success: true, data: outcome.item }
      }
      const { error } = toFailure(outcome?.error, 'createItems')
      return { success: false, error }
    })

    if (outcomes.some((outcome) => outcome.success)) revalidateVault()
    return { success: true, data: outcomes }
  } catch (error) {
    return toFailure(error, 'createItems')
  }
}

export const updateItem = async (input: unknown): Promise<ActionResult<Item>> =>
  action(
    'updateItem',
    updateItemSchema,
    input,
    async ({ id, revision, ...patch }) => {
      const { data } = await updateItemMutation(id, patch, revision)
      return data
    },
  )

export const deleteItem = async (
  input: unknown,
): Promise<ActionResult<{ id: string }>> =>
  action('deleteItem', idSchema, input, async ({ id }) => {
    const { data } = await deleteItemMutation(id)
    return data
  })

// Only reads, so the page stays as it is
export const checkItemGitState = async (
  input: unknown,
): Promise<ActionResult<{ state: ItemGitState }>> =>
  readAction('checkItemGitState', idSchema, input, async ({ id }) => ({
    state: await getItemGitState(id),
  }))

export const toggleFavorite = async (
  input: unknown,
): Promise<ActionResult<Item>> =>
  action('toggleFavorite', flagSchema, input, async ({ id, value }) => {
    const { data } = await setItemFlag(id, 'favorite', value)
    return data
  })

export const togglePinned = async (
  input: unknown,
): Promise<ActionResult<Item>> =>
  action('togglePinned', flagSchema, input, async ({ id, value }) => {
    const { data } = await setItemFlag(id, 'pinned', value)
    return data
  })

// --- Collections ---

export const createCollection = async (
  input: unknown,
): Promise<ActionResult<Collection>> =>
  action('createCollection', createCollectionSchema, input, async (parsed) => {
    const { data } = await createCollectionMutation(parsed)
    return data
  })

export const updateCollection = async (
  input: unknown,
): Promise<ActionResult<Collection>> =>
  action(
    'updateCollection',
    updateCollectionSchema,
    input,
    async ({ id, ...patch }) => {
      const { data } = await updateCollectionMutation(id, patch)
      return data
    },
  )

export const deleteCollection = async (
  input: unknown,
): Promise<ActionResult<{ id: string; itemsUpdated: number }>> =>
  action('deleteCollection', idSchema, input, async ({ id }) => {
    const { data } = await deleteCollectionMutation(id)
    return data
  })

// --- Git ---

// The button sends no message. The CLI may
export const commitChanges = async (
  input: unknown = {},
): Promise<ActionResult<{ hash: string; files: number }>> =>
  action('commitChanges', commitSchema, input, ({ message }) =>
    commitAll(message),
  )

// A vault without Git fails at the first Git call with the right message
export const syncVault = async (
  input: unknown = {},
): Promise<ActionResult<SyncOutcome>> =>
  action('syncVault', syncSchema, input, async () =>
    createGitService(await resolveVaultPath()).sync(),
  )

// --- Conflicts ---

// `side` is the user's word. Only `conflict-sides.ts` turns it into a flag
export const resolveConflict = async (
  input: unknown,
): Promise<ActionResult<{ remaining: number }>> => {
  const result = await action(
    'resolveConflict',
    resolveConflictSchema,
    input,
    async ({ path, side }) => {
      const git = createGitService(await resolveVaultPath())

      await git.resolve(path, side)

      return { remaining: (await git.status()).conflicted.length }
    },
  )

  // Refused when the list on the page is out of date, so it is read again
  if (!result.success) revalidateVault()

  return result
}

// `nothing-to-continue` is a success: the files are ready for Commit
export const completeMerge = async (
  input: unknown = {},
): Promise<ActionResult<ContinueOutcome>> =>
  action('completeMerge', syncSchema, input, async () =>
    createGitService(await resolveVaultPath()).continueOperation(),
  )

// Null when nothing was in progress, for example ended in a terminal
export const abortMerge = async (
  input: unknown = {},
): Promise<ActionResult<{ operation: GitOperation | null }>> =>
  action('abortMerge', syncSchema, input, async () => ({
    operation: await createGitService(
      await resolveVaultPath(),
    ).abortOperation(),
  }))

// Takes a path inside the vault, and the full path stays on the server
export const openInEditor = async (
  input: unknown,
): Promise<ActionResult<{ path: string }>> =>
  readAction('openInEditor', pathSchema, input, async ({ path }) => {
    await openInDefaultApp(await resolveVaultPath(), path)
    return { path }
  })
