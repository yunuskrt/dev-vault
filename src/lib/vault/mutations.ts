import 'server-only'

import { VaultError } from '@/lib/errors'
import { ITEM_CHANGED_MESSAGE } from '@/lib/messages'
import {
  buildBatchCommitMessage,
  buildCommitMessage,
} from '@/lib/git/commit-message'
import { describeForLog, GitError } from '@/lib/git/errors'
import { createGitService, checkRepository } from '@/lib/git/simple-git-service'
import type { GitService } from '@/lib/git/types'
import { createTaskQueue } from '@/lib/task-queue'
import { safeAssetName, uniqueAssetName } from '@/lib/vault/assets'
import { readVaultConfig, resolveVaultPath } from '@/lib/vault/config'
import {
  assetPathFor,
  COLLECTIONS_DIR,
  collectionFilePath,
  isAssetDirectory,
  isVaultManagedPath,
  TYPE_DIRECTORIES,
} from '@/lib/vault/layout'
import { readVault } from '@/lib/vault/reader'
import {
  describeValidationError,
  itemBody,
  itemFrontmatterSchema,
  toItem,
  toItemFrontmatter,
} from '@/lib/vault/schema'
import {
  deleteFiles,
  directoryOf,
  moveFile,
  newItemPath,
  renamedItemPath,
  serializeItem,
  takenNames,
  uniqueSlug,
  vaultFileExists,
  writeCollection,
  writeItem,
  writeNewCollection,
  writeNewFile,
  writeNewItem,
} from '@/lib/vault/writer'
import type { Collection, Item, ItemTypeId } from '@/types/vault'

// Content is written before Git stages it, so a Git error can't lose it

export type MutationResult<T> = {
  data: T
  paths: string[]
  // Always null for now: `autoCommit` commits later, after a pause
  commit: { hash: string } | null
}

const nowIso = (): string => new Date().toISOString()

// `git` is null without a repository. Saving works there too
const openVault = async (): Promise<{
  root: string
  git: GitService | null
}> => {
  const root = await resolveVaultPath()
  const { isRepo } = await checkRepository(root)

  return { root, git: isRepo ? createGitService(root) : null }
}

type OpenVault = {
  root: string
  git: GitService | null
  autoCommit: boolean
}

// Reads the config first: if it is broken, nothing may be written
const openVaultForWriting = async (): Promise<OpenVault> => {
  const vault = await openVault()
  const { autoCommit } = await readVaultConfig(vault.root)

  return { ...vault, autoCommit }
}

// Writes and reads back in memory, so a bad record never reaches the disk
const validated = (candidate: Item): Item => {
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
const definedOnly = <T extends object>(patch: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<T>

// --- Git steps ---

// Why "missing" can be wrong: git-vault-notes.md § Unreadable files
const describeMissing = async (
  git: GitService | null,
  id: string,
  noun: 'item' | 'collection',
): Promise<VaultError> => {
  const conflicted = git ? await git.conflictedPaths() : []

  const match = conflicted.find(
    (path) => path === `${id}.md` || path.endsWith(`/${id}.md`),
  )

  if (match) {
    return new VaultError(
      'PATH_CONFLICTED',
      `\`${match}\` is part of a merge conflict and cannot be saved until it is resolved. Open the conflicts panel in the sidebar to choose which version to keep.`,
    )
  }

  if (conflicted.length > 0) {
    return new VaultError(
      'PATH_CONFLICTED',
      `That ${noun} could not be read, and your vault has unresolved merge conflicts. Resolve them from the conflicts panel in the sidebar and try again.`,
    )
  }

  return new VaultError(
    noun === 'item' ? 'ITEM_NOT_FOUND' : 'COLLECTION_NOT_FOUND',
    `That ${noun} no longer exists.`,
  )
}

// Saving over a conflicted file would delete the other computer's version
const assertWritable = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git || paths.length === 0) return

  const conflicted = await git.conflictedPaths()
  if (conflicted.length === 0) return

  const blocked = paths.filter((path) => conflicted.includes(path))
  if (blocked.length === 0) return

  throw new VaultError(
    'PATH_CONFLICTED',
    // A path inside the vault, so it is safe to show
    `\`${blocked[0]}\` is part of a merge conflict and cannot be saved until it is resolved. Open the conflicts panel in the sidebar to choose which version to keep.`,
  )
}

const stage = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git || paths.length === 0) return

  try {
    await git.stage(paths)
  } catch (error) {
    // The files are already saved, and Commit stages them again
    console.error(`[devvault] staging failed: ${describeForLog(error)}`)
  }
}

// Throws on every Git error except `UNTRACKED_PATH`
const removePaths = async (
  root: string,
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (paths.length === 0) return

  if (!git) {
    await deleteFiles(root, paths)
    return
  }

  // One at a time: `git rm` refuses the whole list for one untracked path
  for (const path of paths) {
    try {
      await git.remove([path])
    } catch (error) {
      if (!(error instanceof GitError && error.code === 'UNTRACKED_PATH')) {
        throw error
      }
      await deleteFiles(root, [path])
    }
  }
}

// `git mv` keeps the item's history when its title changes
const movePath = async (
  root: string,
  git: GitService | null,
  from: string,
  to: string,
): Promise<void> => {
  if (git) {
    try {
      await git.move(from, to)
      return
    } catch (error) {
      if (!(error instanceof GitError && error.code === 'UNTRACKED_PATH')) {
        throw error
      }
    }
  }

  await moveFile(root, from, to)
}

// --- autoCommit ---

// Long enough to turn a burst of edits into one commit
const AUTO_COMMIT_DEBOUNCE_MS = 5_000

type PendingAutoCommit = {
  timer: ReturnType<typeof setTimeout>
  messages: string[]
}

const pending = new Map<string, PendingAutoCommit>()

// On the server, because a component would drop the timer on navigation
const scheduleAutoCommit = (root: string, message: string): void => {
  const existing = pending.get(root)
  if (existing) clearTimeout(existing.timer)

  const messages = [...(existing?.messages ?? []), message]

  const timer = setTimeout(() => {
    pending.delete(root)

    void commitAll(
      // A burst has no single subject, so it gets the general message
      messages.length === 1 ? messages[0] : undefined,
    ).catch((error: unknown) => {
      console.error(
        `[devvault] autoCommit failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    })
  }, AUTO_COMMIT_DEBOUNCE_MS)

  // Or the timer keeps the process alive and `next build` hangs
  timer.unref?.()

  pending.set(root, { timer, messages })
}

// For tests
export const cancelPendingAutoCommits = (): void => {
  for (const { timer } of pending.values()) clearTimeout(timer)
  pending.clear()
}

// --- Commit ---

// Only DevVault's paths: the repository may hold the user's other files
export const commitAll = async (
  message?: string,
): Promise<{ hash: string; files: number }> => {
  const { root, git } = await openVault()

  if (!git) {
    throw new GitError(
      'NOT_A_REPOSITORY',
      'This vault is not a Git repository yet. Run `git init` inside it to start versioning your items.',
    )
  }

  const status = await git.status()

  const paths = [
    ...new Set([
      ...status.staged,
      ...status.modified,
      ...status.created,
      ...status.deleted,
      ...status.untracked,
      // A rename is in none of the lists above. `git mv` recorded the old path
      ...status.renamed.map((rename) => rename.to),
    ]),
  ].filter(isVaultManagedPath)

  if (paths.length === 0) {
    throw new GitError(
      'NOTHING_TO_COMMIT',
      'There is nothing to commit — the vault has no uncommitted changes.',
    )
  }

  // `git add` fails on these: git-vault-notes.md § Staging and renames
  const alreadyStaged = new Set(status.staged)
  const toStage: string[] = []

  for (const path of paths) {
    if (alreadyStaged.has(path) && !(await vaultFileExists(root, path)))
      continue
    toStage.push(path)
  }

  await git.stage(toStage)
  const { hash } = await git.commit(
    message ?? buildBatchCommitMessage(paths.length),
  )

  // Everything committed, which is the number the sidebar showed
  return { hash, files: paths.length }
}

// --- Items ---

// Not derived from `Item`: `Omit` on a union drops `content` and `url`
export type NewItemInput = {
  type: ItemTypeId
  title: string
  description?: string
  collectionIds?: string[]
  tags?: string[]
  favorite?: boolean
  pinned?: boolean
  content?: string
  language?: string
  url?: string
  fileName?: string
}

// `type` can't change: it would move the file and need other fields
export type ItemPatch = Partial<Omit<NewItemInput, 'type'>>

// One at a time: two at once would find the same id or name free
const saving = createTaskQueue('save-item')

// `save` gives null when a file took the name after the look
const saveWithFreeId = async <T>(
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

// What new items know of the vault, kept up to date as each is saved
type KnownNames = {
  ids: Set<string>
  // On disk, in lower case, per directory. Read when first needed
  names: Map<string, Set<string>>
}

const readKnownNames = async (root: string): Promise<KnownNames> => {
  const { items } = await readVault(root)
  return { ids: new Set(items.map(({ id }) => id)), names: new Map() }
}

const namesIn = async (
  root: string,
  known: KnownNames,
  directory: string,
): Promise<Set<string>> => {
  const cached = known.names.get(directory)
  if (cached) return cached

  const names = await takenNames(root, directory)
  known.names.set(directory, names)
  return names
}

// Writes the file only. The caller stages it and schedules the commit
const writeItemFile = async (
  { root, git }: OpenVault,
  input: NewItemInput,
  known: KnownNames,
): Promise<{ item: Item; path: string }> => {
  const { type, title, fileName } = input
  const directory = TYPE_DIRECTORIES[type]

  // Has no next name to try: context/docs/code-notes.md § Slugs
  const isBinary = isAssetDirectory(directory)
  const names = isBinary
    ? new Set<string>()
    : await namesIn(root, known, directory)

  const timestamp = nowIso()

  // The id never changes again, even when the title does
  const saveAs = async (
    id: string,
  ): Promise<{ item: Item; path: string } | null> => {
    const item = validated({
      collectionIds: [],
      tags: [],
      favorite: false,
      pinned: false,
      ...definedOnly(input),
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
    } as Item)

    const path = newItemPath(type, id, fileName)

    // Its file can be missing: git-vault-notes.md § Unreadable files
    await assertWritable(git, [path])

    if (await writeNewItem(root, item, path)) return { item, path }
    if (!isBinary) return null

    throw new VaultError(
      'ITEM_EXISTS',
      `An item already describes the file \`${fileName}\`. Rename the file, or edit the existing item.`,
    )
  }

  const saved = await saveWithFreeId(title, known.ids, names, saveAs)
  known.ids.add(saved.item.id)
  if (!isBinary) names.add(`${saved.item.id}.md`)

  return saved
}

const scheduleAdd = ({ root, autoCommit }: OpenVault, item: Item): void => {
  if (autoCommit) {
    scheduleAutoCommit(root, buildCommitMessage('Add', item.type, item.title))
  }
}

const addItem = async (
  vault: OpenVault,
  input: NewItemInput,
): Promise<MutationResult<Item>> => {
  const known = await readKnownNames(vault.root)
  const { item, path } = await writeItemFile(vault, input, known)

  await stage(vault.git, [path])
  scheduleAdd(vault, item)

  return { data: item, paths: [path], commit: null }
}

export const createItem = async (
  input: NewItemInput,
): Promise<MutationResult<Item>> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () => addItem(vault, input))
}

export type ItemsOutcome = { item: Item } | { error: unknown }

// Reads the vault once, so a batch costs little more than one item
export const createItems = async (
  inputs: readonly NewItemInput[],
): Promise<ItemsOutcome[]> => {
  const vault = await openVaultForWriting()

  return saving.enqueue(vault.root, async () => {
    const known = await readKnownNames(vault.root)
    const outcomes: ItemsOutcome[] = []
    const paths: string[] = []

    for (const input of inputs) {
      try {
        const { item, path } = await writeItemFile(vault, input, known)
        outcomes.push({ item })
        paths.push(path)
        scheduleAdd(vault, item)
      } catch (error) {
        outcomes.push({ error })
      }
    }

    await stage(vault.git, paths)
    return outcomes
  })
}

const assertNotIgnored = async (
  git: GitService | null,
  paths: string[],
): Promise<void> => {
  if (!git) return

  let ignored: string[]
  try {
    ignored = await git.ignoredPaths(paths)
  } catch (error) {
    // As with staging, a save doesn't fail because of Git
    console.error(
      `[devvault] could not check the ignore rules: ${describeForLog(error)}`,
    )
    return
  }

  if (ignored.length === 0) return

  throw new VaultError(
    'ASSET_IGNORED',
    `Git ignores \`${ignored[0]}\`, so it would never be committed. Rename the file or change your ignore rules.`,
  )
}

// The caller may still have to remove the file it gets the name of
const writeAsset = async (
  { root, git }: OpenVault,
  directory: string,
  name: string,
  bytes: Uint8Array,
): Promise<string> => {
  const taken = await takenNames(root, directory)

  for (;;) {
    // The `.md` too: `a` would write its own over a file named `a.md`
    const fileName = uniqueAssetName(
      name,
      (candidate) => taken.has(candidate) || taken.has(`${candidate}.md`),
    )
    const path = `${directory}/${fileName}`

    await assertNotIgnored(git, [path, `${path}.md`])

    if (await writeNewFile(root, path, bytes)) return fileName
    // Another program was faster
    taken.add(fileName)
  }
}

export type NewAssetInput = Pick<
  NewItemInput,
  'title' | 'description' | 'collectionIds' | 'tags'
> & {
  type: 'image' | 'file'
  // As uploaded. It is cleaned before it becomes a path
  fileName: string
  bytes: Uint8Array
  // Aborted when the browser cancels or goes away
  signal?: AbortSignal
}

// The file and the `.md` that describes it: both are saved, or neither
export const createAssetItem = async ({
  fileName: rawName,
  bytes,
  signal,
  ...fields
}: NewAssetInput): Promise<MutationResult<Item>> => {
  const vault = await openVaultForWriting()

  return saving.enqueue(vault.root, async () => {
    const directory = TYPE_DIRECTORIES[fields.type]
    const fileName = await writeAsset(
      vault,
      directory,
      safeAssetName(rawName),
      bytes,
    )
    const assetPath = `${directory}/${fileName}`

    try {
      // Not earlier: after the last byte, the news comes a moment late
      if (signal?.aborted) {
        throw new VaultError('UPLOAD_CANCELLED', 'The upload was cancelled.')
      }

      const { data, paths, commit } = await addItem(vault, {
        ...fields,
        fileName,
      })
      await stage(vault.git, [assetPath])

      return { data, paths: [assetPath, ...paths], commit }
    } catch (error) {
      // A failed cleanup must not hide the real error
      await deleteFiles(vault.root, [assetPath]).catch(() => undefined)
      throw error
    }
  })
}

// An unchanged item isn't written, so a save without edits gives no diff
const changeItem = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
  patch: ItemPatch,
  revision?: string,
): Promise<MutationResult<Item>> => {
  const vault = await readVault(root)

  const current = vault.items.find((item) => item.id === id)
  const currentPath = vault.itemPaths.get(id)

  if (!current || !currentPath) {
    throw await describeMissing(git, id, 'item')
  }

  if (revision !== undefined && vault.itemRevisions.get(id) !== revision) {
    throw new VaultError('ITEM_CHANGED', ITEM_CHANGED_MESSAGE)
  }

  const candidate = validated({
    ...current,
    ...definedOnly(patch),
    id: current.id,
    type: current.type,
    createdAt: current.createdAt,
  } as Item)

  // The user may have named the file, so only a new title renames it
  const nextPath =
    candidate.title === current.title
      ? null
      : renamedItemPath(
          candidate,
          currentPath,
          await takenNames(root, directoryOf(currentPath), currentPath),
        )

  if (serializeItem(candidate) === serializeItem(current) && !nextPath) {
    // A write here would change `updatedAt` for nothing
    return { data: current, paths: [], commit: null }
  }

  // After the check above, so only a real change can be refused
  await assertWritable(git, [currentPath])

  const { favorite, pinned } = current
  const isEdited =
    serializeItem({ ...candidate, favorite, pinned }) !== serializeItem(current)

  // A favorite or a pin isn't an edit, so the item keeps its date
  const item = isEdited
    ? validated({ ...candidate, updatedAt: nowIso() })
    : candidate

  // Moved first, or the old path would be left with the new content
  if (nextPath) await movePath(root, git, currentPath, nextPath)

  const path = nextPath ?? currentPath
  await writeItem(root, item, path)

  // Not the old path: git-vault-notes.md § Staging and renames
  await stage(git, [path])

  const touched = nextPath ? [currentPath, nextPath] : [path]

  if (autoCommit)
    scheduleAutoCommit(
      root,
      buildCommitMessage('Update', item.type, item.title),
    )

  return { data: item, paths: touched, commit: null }
}

export const updateItem = async (
  id: string,
  patch: ItemPatch,
  // The file's hash when the form opened. Left out, the save goes through
  revision?: string,
): Promise<MutationResult<Item>> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () =>
    changeItem(vault, id, patch, revision),
  )
}

// Deletes an image or file together with its `.md` file
export const deleteItem = async (
  id: string,
): Promise<MutationResult<{ id: string }>> => {
  const { root, git, autoCommit } = await openVaultForWriting()
  const vault = await readVault(root)

  const item = vault.items.find((entry) => entry.id === id)
  const path = vault.itemPaths.get(id)

  if (!item || !path) {
    throw await describeMissing(git, id, 'item')
  }

  const assetPath = assetPathFor(item.type, path)

  const paths = assetPath ? [path, assetPath] : [path]

  // A delete would drop the other computer's version without asking
  await assertWritable(git, paths)

  await removePaths(root, git, paths)
  if (autoCommit)
    scheduleAutoCommit(
      root,
      buildCommitMessage('Delete', item.type, item.title),
    )

  return { data: { id }, paths, commit: null }
}

// Takes the value, so two quick clicks end on the last one
export const setItemFlag = async (
  id: string,
  flag: 'favorite' | 'pinned',
  value: boolean,
): Promise<MutationResult<Item>> => updateItem(id, { [flag]: value })

// --- Collections ---

export type NewCollectionInput = { name: string; description?: string }

const COLLECTION_EXISTS_MESSAGE = 'A collection with that name already exists.'

// Letter case doesn't count, accents do
const isSameName = (a: string, b: string): boolean =>
  a.trim().localeCompare(b.trim(), 'en', { sensitivity: 'accent' }) === 0

const assertFreeName = (
  collections: readonly Collection[],
  name: string,
  exceptId?: string,
): void => {
  const taken = collections.some(
    (collection) =>
      collection.id !== exceptId && isSameName(collection.name, name),
  )
  if (taken)
    throw new VaultError('COLLECTION_EXISTS', COLLECTION_EXISTS_MESSAGE)
}

export const createCollection = async (
  input: NewCollectionInput,
): Promise<MutationResult<Collection>> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () => addCollection(vault, input))
}

const addCollection = async (
  { root, git, autoCommit }: OpenVault,
  input: NewCollectionInput,
): Promise<MutationResult<Collection>> => {
  const vault = await readVault(root)
  assertFreeName(vault.collections, input.name)

  const saveAs = async (
    id: string,
  ): Promise<{ collection: Collection; path: string } | null> => {
    const collection: Collection = {
      id,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      // Only for the type. The real value comes from the items on each read
      updatedAt: nowIso(),
    }
    const path = collectionFilePath(id)

    await assertWritable(git, [path])
    const isSaved = await writeNewCollection(root, collection, path)
    return isSaved ? { collection, path } : null
  }

  const { collection, path } = await saveWithFreeId(
    input.name,
    new Set(vault.collections.map(({ id }) => id)),
    await takenNames(root, COLLECTIONS_DIR),
    saveAs,
  )
  await stage(git, [path])
  if (autoCommit)
    scheduleAutoCommit(
      root,
      buildCommitMessage('Add', 'collection', collection.name),
    )

  return { data: collection, paths: [path], commit: null }
}

type CollectionPatch = { name?: string; description?: string }

export const updateCollection = async (
  id: string,
  patch: CollectionPatch,
): Promise<MutationResult<Collection>> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () => changeCollection(vault, id, patch))
}

const changeCollection = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
  patch: CollectionPatch,
): Promise<MutationResult<Collection>> => {
  const vault = await readVault(root)

  const current = vault.collections.find((collection) => collection.id === id)
  const currentPath = vault.collectionPaths.get(id)

  if (!current || !currentPath) {
    throw await describeMissing(git, id, 'collection')
  }

  // Two of one name, written by hand, can still be edited
  if (patch.name !== undefined && !isSameName(patch.name, current.name)) {
    assertFreeName(vault.collections, patch.name, id)
  }

  // An empty description is none, so the form can clear it
  const { description, ...merged } = { ...current, ...definedOnly(patch) }
  const collection: Collection = description
    ? { ...merged, description }
    : merged

  // Named after its id, so a new name never moves the file
  if (
    collection.name === current.name &&
    collection.description === current.description
  ) {
    return { data: current, paths: [], commit: null }
  }

  await assertWritable(git, [currentPath])

  const path = await writeCollection(root, collection, currentPath)
  await stage(git, [path])
  if (autoCommit)
    scheduleAutoCommit(
      root,
      buildCommitMessage('Update', 'collection', collection.name),
    )

  return { data: collection, paths: [path], commit: null }
}

type DeletedCollection = { id: string; itemsUpdated: number }

// Queued, or an item saved meanwhile could be written over
export const deleteCollection = async (
  id: string,
): Promise<MutationResult<DeletedCollection>> => {
  const vault = await openVaultForWriting()
  return saving.enqueue(vault.root, () => removeCollection(vault, id))
}

// Items hold the membership, so each of them is rewritten too
const removeCollection = async (
  { root, git, autoCommit }: OpenVault,
  id: string,
): Promise<MutationResult<DeletedCollection>> => {
  const vault = await readVault(root)

  const collection = vault.collections.find((entry) => entry.id === id)
  const path = vault.collectionPaths.get(id)

  if (!collection || !path) {
    throw await describeMissing(git, id, 'collection')
  }

  const members = vault.items.filter((item) => item.collectionIds.includes(id))

  // All checked first, or a late conflict would leave half of it done
  await assertWritable(git, [
    path,
    ...members.flatMap((member) => vault.itemPaths.get(member.id) ?? []),
  ])

  // First, so a removal that Git refuses leaves the items untouched
  await removePaths(root, git, [path])

  const updatedPaths: string[] = []

  for (const member of members) {
    const memberPath = vault.itemPaths.get(member.id)
    if (!memberPath) continue

    const next = validated({
      ...member,
      collectionIds: member.collectionIds.filter((entry) => entry !== id),
      updatedAt: nowIso(),
    } as Item)

    await writeItem(root, next, memberPath)
    updatedPaths.push(memberPath)
  }

  await stage(git, updatedPaths)
  if (autoCommit)
    scheduleAutoCommit(
      root,
      buildCommitMessage('Delete', 'collection', collection.name),
    )

  return {
    data: { id, itemsUpdated: members.length },
    paths: [path, ...updatedPaths],
    commit: null,
  }
}
