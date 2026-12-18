'use server'

import path from 'node:path'

import { z } from 'zod'

import { GitError } from '@/lib/git/errors'
import { toAddress } from '@/lib/git/setup'
import {
  action,
  readAction,
  revalidateVault,
  toFailure,
} from '@/lib/server-action'
import { assertNotSetByHand, resolveVaultPath } from '@/lib/vault/config'
import {
  addRemote,
  changeRemote,
  checkFolder,
  cloneVault,
  connectVault,
  createVault,
  inspectFolder,
  isAddressError,
  isFolderError,
  removeRemote,
} from '@/lib/vault/setup'
import { forgetVault, readOpenVault, switchVault } from '@/lib/vault/vault-list'
import type { ActionErrorCode, ActionResult } from '@/types/actions'
import type { FolderCheck } from '@/types/setup'

// The same code as `devvault init`, so both accept the same folders

// A relative one would land in the folder that DevVault runs from
const folderSchema = z
  .string()
  .trim()
  .min(1, 'Name a folder.')
  .max(1_000, 'That path is too long.')
  .refine((typed) => /^~($|[/\\])/.test(typed) || path.isAbsolute(typed), {
    message: 'Use a full path, such as ~/devvault.',
  })

const addressSchema = z
  .string()
  .trim()
  .min(1, 'Name a Git address.')
  .max(2_000, 'That address is too long.')

const checkSchema = z.object({
  folder: folderSchema,
  use: z.enum(['create', 'connect', 'clone']),
})

const createSchema = z.object({
  folder: folderSchema,
  remote: addressSchema.optional(),
})

const connectSchema = z.object({ folder: folderSchema, startGit: z.boolean() })

const cloneSchema = z.object({ address: addressSchema, folder: folderSchema })

const remoteSchema = z.object({ folder: folderSchema, address: addressSchema })

const vaultRemoteSchema = z.object({ address: addressSchema })

// A folder from the list as Settings showed it, never a name
const listedVaultSchema = z.object({
  path: z
    .string()
    .trim()
    .max(1_000)
    .regex(/^~|[/\\]/, 'Choose a vault from the list.'),
})

const FIELD_CODES: Record<string, ActionErrorCode> = {
  folder: 'FOLDER_REFUSED',
  address: 'ADDRESS_REFUSED',
  remote: 'ADDRESS_REFUSED',
}

// Input that fails the schema goes under its field too
const setupCode = (error: unknown): ActionErrorCode | undefined => {
  if (error instanceof z.ZodError) {
    return FIELD_CODES[String(error.issues[0]?.path[0])]
  }
  if (isFolderError(error)) return 'FOLDER_REFUSED'
  if (isAddressError(error)) return 'ADDRESS_REFUSED'
  return undefined
}

// The dialog has only the address, so a remote there already goes under it
const vaultRemoteCode = (error: unknown): ActionErrorCode | undefined => {
  if (error instanceof GitError && error.code === 'REMOTE_EXISTS') {
    return 'ADDRESS_REFUSED'
  }
  const code = setupCode(error)
  return code === 'ADDRESS_REFUSED' ? code : undefined
}

export const checkSetupFolder = async (
  input: unknown,
): Promise<ActionResult<FolderCheck>> =>
  readAction(
    'checkSetupFolder',
    checkSchema,
    input,
    async ({ folder, use }) => {
      assertNotSetByHand()
      const { kind } = await inspectFolder(folder)
      // Create offers to use a vault that is there, as the terminal does
      const asked = use === 'create' && kind === 'vault' ? 'connect' : use
      const { isRepository } = await checkFolder(folder, asked)
      return { isVault: kind === 'vault', isRepository }
    },
    setupCode,
  )

// A remote that fails leaves the vault made, so the screen asks again
export const createVaultFromSetup = async (
  input: unknown,
): Promise<ActionResult<{ remoteError: string | null }>> => {
  const result = await readAction(
    'createVaultFromSetup',
    createSchema,
    input,
    async ({ folder, remote }) => {
      assertNotSetByHand()
      // A wrong one must show before anything is made
      const address = remote === undefined ? undefined : toAddress(remote)
      await createVault(folder)
      if (address === undefined) return { remoteError: null }

      try {
        await addRemote(folder, address)
        return { remoteError: null }
      } catch (error) {
        const failure = toFailure(error, 'createVaultFromSetup', setupCode)
        return { remoteError: failure.error }
      }
    },
    setupCode,
  )

  if (result.success && result.data.remoteError === null) revalidateVault()
  return result
}

export const addRemoteFromSetup = async (
  input: unknown,
): Promise<ActionResult<null>> =>
  action(
    'addRemoteFromSetup',
    remoteSchema,
    input,
    async ({ folder, address }) => {
      assertNotSetByHand()
      await addRemote(folder, address)
      return null
    },
    setupCode,
  )

export const connectVaultFromSetup = async (
  input: unknown,
): Promise<ActionResult<null>> =>
  action(
    'connectVaultFromSetup',
    connectSchema,
    input,
    async ({ folder, startGit }) => {
      assertNotSetByHand()
      await connectVault(folder, { startGit })
      return null
    },
    setupCode,
  )

export const cloneVaultFromSetup = async (
  input: unknown,
): Promise<ActionResult<{ kind: 'connected' | 'created' }>> =>
  action(
    'cloneVaultFromSetup',
    cloneSchema,
    input,
    async ({ address, folder }) => {
      assertNotSetByHand()
      return cloneVault(address, folder)
    },
    setupCode,
  )

// Changes the open vault, not which one opens, so `DEVVAULT_PATH` is fine
export const addRemoteToVault = async (
  input: unknown,
): Promise<ActionResult<null>> =>
  action(
    'addRemoteToVault',
    vaultRemoteSchema,
    input,
    async ({ address }) => {
      await addRemote(await resolveVaultPath(), address)
      return null
    },
    vaultRemoteCode,
  )

export const changeVaultRemote = async (
  input: unknown,
): Promise<ActionResult<null>> =>
  action(
    'changeVaultRemote',
    vaultRemoteSchema,
    input,
    async ({ address }) => {
      await changeRemote(await resolveVaultPath(), address)
      return null
    },
    vaultRemoteCode,
  )

export const removeVaultRemote = async (): Promise<ActionResult<null>> =>
  action('removeVaultRemote', z.object({}), {}, async () => {
    await removeRemote(await resolveVaultPath())
    return null
  })

// Only a vault in the list: the service refuses any other folder
export const switchToVault = async (
  input: unknown,
): Promise<ActionResult<{ name: string }>> =>
  action('switchToVault', listedVaultSchema, input, async ({ path }) => {
    const { name } = await switchVault(path)
    return { name }
  })

export const forgetVaultFromList = async (
  input: unknown,
): Promise<ActionResult<null>> =>
  action('forgetVaultFromList', listedVaultSchema, input, async ({ path }) => {
    await forgetVault(path)
    return null
  })

// Null when no vault opens. A page compares it before it changes anything
export const readOpenVaultKey = async (): Promise<string | null> => {
  try {
    return (await readOpenVault()).key
  } catch {
    return null
  }
}
