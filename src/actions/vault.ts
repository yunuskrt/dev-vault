'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { VaultError } from '@/lib/errors'
import { ITEM_LIMITS } from '@/lib/item-limits'
import { GitError, describeForLog } from '@/lib/git/errors'
import { createGitService } from '@/lib/git/simple-git-service'
import type {
  ContinueOutcome,
  GitOperation,
  SyncOutcome,
} from '@/lib/git/types'
import { isWebUrl } from '@/lib/safe-url'
import { resolveVaultPath } from '@/lib/vault/config'
import { getItemGitState } from '@/lib/vault/git-state'
import { openInDefaultApp } from '@/lib/vault/open-external'
import {
  commitAll,
  createCollection as createCollectionMutation,
  createItem as createItemMutation,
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

const ITEM_TYPES = [
  'snippet',
  'prompt',
  'note',
  'command',
  'file',
  'image',
  'url',
] as const

// Limits for readability, not security
const title = z
  .string()
  .trim()
  .min(1, 'A title is required.')
  .max(ITEM_LIMITS.title)
const description = z.string().trim().max(ITEM_LIMITS.description).optional()
const content = z.string().max(ITEM_LIMITS.content).optional()

// Only here: a link already in a vault must still load from its file
const webUrl = z
  .url('That is not a valid URL.')
  .refine(isWebUrl, 'The address must start with http:// or https://.')

const itemFields = {
  description,
  content,
  language: z.string().trim().max(ITEM_LIMITS.language).optional(),
  url: webUrl.optional(),
  fileName: z.string().trim().max(255).optional(),
  collectionIds: z.array(z.string().min(1)).max(100).optional(),
  tags: z
    .array(z.string().trim().min(1).max(ITEM_LIMITS.tag))
    .max(ITEM_LIMITS.tags)
    .optional(),
  favorite: z.boolean().optional(),
  pinned: z.boolean().optional(),
}

const createItemSchema = z.object({
  type: z.enum(ITEM_TYPES),
  title,
  ...itemFields,
})

const updateItemSchema = z.object({
  id: z.string().min(1),
  // A hash from the page. Left out, the save replaces what is on disk
  revision: z.string().min(1).max(100).optional(),
  // No `type`: changing it would move the file and need other fields
  title: title.optional(),
  ...itemFields,
})

const idSchema = z.object({ id: z.string().min(1) })

const flagSchema = z.object({ id: z.string().min(1), value: z.boolean() })

const createCollectionSchema = z.object({
  name: z.string().trim().min(1, 'A name is required.').max(200),
  description,
})

const updateCollectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(200).optional(),
  description,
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

const firstIssue = (error: z.ZodError): string =>
  error.issues[0]?.message ?? 'That input is not valid.'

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
): Promise<ActionResult<{ remaining: number }>> =>
  action(
    'resolveConflict',
    resolveConflictSchema,
    input,
    async ({ path, side }) => {
      const git = createGitService(await resolveVaultPath())

      await git.resolve(path, side)

      return { remaining: (await git.status()).conflicted.length }
    },
  )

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
  action('openInEditor', pathSchema, input, async ({ path }) => {
    await openInDefaultApp(await resolveVaultPath(), path)
    return { path }
  })
