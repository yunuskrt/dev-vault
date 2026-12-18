import 'server-only'

import { VaultError } from '@/lib/errors'
import { checkRepository, createGitService } from '@/lib/git/simple-git-service'
import type { GitService } from '@/lib/git/types'
import { createTaskQueue } from '@/lib/task-queue'
import { readVaultConfig, resolveVaultPath } from '@/lib/vault/config'
import {
  describeValidationError,
  itemBody,
  itemFrontmatterSchema,
  toItem,
  toItemFrontmatter,
} from '@/lib/vault/schema'
import { uniqueSlug } from '@/lib/vault/writer'
import type { Item } from '@/types/vault'

export type MutationResult<T> = {
  data: T
  paths: string[]
  // Always null for now: `autoCommit` commits later, after a pause
  commit: { hash: string } | null
}

export const nowIso = (): string => new Date().toISOString()

// `git` is null without a repository. Saving works there too
export const openVault = async (
  given?: string,
): Promise<{
  root: string
  git: GitService | null
}> => {
  const root = given ?? (await resolveVaultPath())
  const { isRepo } = await checkRepository(root)

  return { root, git: isRepo ? createGitService(root) : null }
}

export type OpenVault = {
  root: string
  git: GitService | null
  autoCommit: boolean
}

// Reads the config first: if it is broken, nothing may be written
export const openVaultForWriting = async (): Promise<OpenVault> => {
  const vault = await openVault()
  const { autoCommit } = await readVaultConfig(vault.root)

  return { ...vault, autoCommit }
}

// Writes and reads back in memory, so a bad record never reaches the disk
export const validated = (candidate: Item): Item => {
  const parsed = itemFrontmatterSchema.safeParse(toItemFrontmatter(candidate))

  if (!parsed.success) {
    throw new VaultError(
      'ITEM_INVALID',
      `This item cannot be saved: ${describeValidationError(parsed.error)}.`,
    )
  }

  return toItem(parsed.data, itemBody(candidate))
}

// Or a partial patch would empty the fields it leaves out
export const definedOnly = <T extends object>(patch: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<T>

// One at a time: two at once would find the same id or name free
const saving = createTaskQueue('save-item')

// The config is read before the wait, as it decides if we may write
export const queued = async <T>(
  task: (vault: OpenVault) => Promise<T>,
): Promise<T> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () => task(vault))
}

// `save` gives null when a file took the name after the look
export const saveWithFreeId = async <T>(
  title: string,
  ids: ReadonlySet<string>,
  names: Set<string>,
  save: (id: string) => Promise<T | null>,
): Promise<T> => {
  for (;;) {
    const id = uniqueSlug(
      title,
      (candidate) => ids.has(candidate) || names.has(`${candidate}.md`),
    )

    const saved = await save(id)
    if (saved !== null) return saved

    names.add(`${id}.md`)
  }
}
