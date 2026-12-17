import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { toAbsolutePath } from '@/lib/filesystem/paths'
import { readTextFile } from '@/lib/filesystem/read-write'
import { isMarkdown, walkVault } from '@/lib/filesystem/walk'
import { GitError, messageFor } from '@/lib/git/errors'
import type { GitErrorCode } from '@/lib/git/types'
import {
  addOrigin,
  changeRemoteAddress,
  removeRemoteInUse,
} from '@/lib/git/remote'
import {
  cloneRepository,
  commitPaths,
  currentBranch,
  findRepositoryTop,
  hasCommit,
  isRepositoryTop,
  startRepository,
  toAddress,
} from '@/lib/git/setup'
import {
  createGitService,
  hasIdentity,
  isGitInstalled,
} from '@/lib/git/simple-git-service'
import { parseFrontmatter } from '@/lib/markdown/frontmatter'
import { newVaultConfig, readVaultConfig } from '@/lib/vault/config'
import {
  COLLECTIONS_DIR,
  CONFIG_PATH,
  TYPE_DIRECTORIES,
  vaultGitignore,
} from '@/lib/vault/layout'
import { itemFrontmatterSchema } from '@/lib/vault/schema'
import { readSettings, saveVaultPath } from '@/lib/vault/settings'
import { vaultFileExists, writeNewFile } from '@/lib/vault/writer'
import type { FolderUse } from '@/types/setup'

// Deletes and overwrites nothing. The path is saved last, after the rest

export type FolderState =
  // Missing, or nothing but hidden files, a README or a license
  | { kind: 'new'; isRepository: boolean }
  | { kind: 'vault'; isRepository: boolean }
  | { kind: 'other-files' }
  | { kind: 'inside-repository' }
  | { kind: 'not-a-folder' }

export type { FolderUse }

export type GitCheck =
  { ok: true } | { ok: false; code: 'GIT_NOT_INSTALLED' | 'IDENTITY_UNSET' }

const GITIGNORE = '.gitignore'

// Only another answer, or a login that the user repairs meanwhile, helps
const ADDRESS_ERRORS: readonly GitErrorCode[] = [
  'ADDRESS_INVALID',
  'REMOTE_NOT_EMPTY',
  'AUTH_FAILED',
  'REMOTE_UNREACHABLE',
  'TIMEOUT',
]

// Another folder may work, where another try of the same one wouldn't
export const isFolderError = (error: unknown): error is VaultError =>
  error instanceof VaultError &&
  (error.code === 'FOLDER_REFUSED' || error.code === 'CONFIG_INVALID')

export const isAddressError = (error: unknown): error is GitError =>
  error instanceof GitError && ADDRESS_ERRORS.includes(error.code)

const REFUSALS = {
  'other-files':
    "That folder holds other files, and a vault's `.gitignore` would hide them from Git. Choose an empty folder or a new one.",
  'inside-repository':
    'That folder is inside another Git repository, and a vault needs one of its own. Choose a folder outside it, or run `git init` in the folder first.',
  'not-a-folder': 'That path is a file, not a folder.',
} as const

const NO_VAULT = 'There is no vault in that folder.'

const UNUSABLE =
  "DevVault can't use that folder. Check its path, and that the disk isn't full."

// The limit of one folder name on macOS, Linux and Windows
const MAX_NAME_LENGTH = 255

const refuse = (message: string): VaultError =>
  new VaultError('FOLDER_REFUSED', message)

// Node's own errors hold the full path, which a browser must not get
const withFolderErrors = async <T>(task: () => Promise<T>): Promise<T> => {
  try {
    return await task()
  } catch (error) {
    if (error instanceof VaultError || error instanceof GitError) throw error

    const { code } = error as NodeJS.ErrnoException
    if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
      throw refuse("DevVault can't read and write in that folder.")
    }
    if (typeof code === 'string') {
      throw refuse(UNUSABLE)
    }
    throw error
  }
}

// Or the next try only says that the folder isn't empty
const withCloneKept = async <T>(task: () => Promise<T>): Promise<T> => {
  const note =
    ' The clone is still there. Once this is fixed, use that folder instead of cloning again.'

  try {
    return await task()
  } catch (error) {
    if (error instanceof VaultError) {
      throw new VaultError(error.code, error.message + note)
    }
    if (error instanceof GitError) {
      throw new GitError(error.code, error.message + note)
    }
    throw error
  }
}

const statOrNull = async (target: string) => {
  try {
    return await fs.stat(target)
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    if (code === 'ENOENT' || code === 'ENOTDIR') return null
    throw error
  }
}

// The folder itself, or the first one above it that is there
const nearestExisting = async (folder: string): Promise<string> => {
  let current = folder
  while (!(await statOrNull(current))) current = path.dirname(current)
  return current
}

// A real item, as a code project can have a `notes/` folder too
const hasItem = async (root: string): Promise<boolean> => {
  for (const directory of Object.values(TYPE_DIRECTORIES)) {
    const folder = path.join(root, directory)
    if (!(await statOrNull(folder))?.isDirectory()) continue

    for (const file of (await walkVault(folder)).filter(isMarkdown)) {
      try {
        const { data } = parseFrontmatter(await readTextFile(folder, file))
        const item = itemFrontmatterSchema.safeParse(data).data
        if (item && TYPE_DIRECTORIES[item.type] === directory) return true
      } catch {
        // Not readable as an item, so it proves nothing
      }
    }
  }

  return false
}

const isWithoutContent = (name: string): boolean =>
  name.startsWith('.') || /^(readme|licen[cs]e)(\.[a-z]+)?$/i.test(name)

export const inspectFolder = (typed: string): Promise<FolderState> =>
  withFolderErrors(async () => {
    const folder = toAbsolutePath(typed)
    // Windows only says that it isn't there, so it would look new
    if (folder.split(path.sep).some((name) => name.length > MAX_NAME_LENGTH)) {
      throw refuse(UNUSABLE)
    }
    const existing = await nearestExisting(folder)

    if (!(await fs.stat(existing)).isDirectory()) {
      return { kind: 'not-a-folder' }
    }

    const top = await findRepositoryTop(existing)
    if (existing !== folder) {
      return top
        ? { kind: 'inside-repository' }
        : { kind: 'new', isRepository: false }
    }

    const isRepository = await isRepositoryTop(folder)
    if (top && !isRepository) return { kind: 'inside-repository' }

    const isBare = (await fs.readdir(folder)).every(isWithoutContent)
    const hasConfig = await vaultFileExists(folder, CONFIG_PATH)
    // Its first commit failed, so `createVault` has to finish it
    const isUnfinished =
      hasConfig && isBare && isRepository && !(await hasCommit(folder))

    if (!isUnfinished && (hasConfig || (await hasItem(folder)))) {
      return { kind: 'vault', isRepository }
    }

    return isBare ? { kind: 'new', isRepository } : { kind: 'other-files' }
  })

// Takes the folder, as a repository can have a name and email of its own
export const checkGit = (typed: string): Promise<GitCheck> =>
  withFolderErrors(async () => {
    const existing = await nearestExisting(toAbsolutePath(typed))
    const folder = (await fs.stat(existing)).isDirectory()
      ? existing
      : path.dirname(existing)

    if (!(await isGitInstalled(folder))) {
      return { ok: false, code: 'GIT_NOT_INSTALLED' }
    }

    return (await hasIdentity(folder))
      ? { ok: true }
      : { ok: false, code: 'IDENTITY_UNSET' }
  })

const assertGit = async (folder: string): Promise<void> => {
  const check = await checkGit(folder)
  if (!check.ok) throw new GitError(check.code, messageFor(check.code))
}

// Before anything is written: broken settings would only show at the end
const assertReady = async (folder: string): Promise<void> => {
  await readSettings()
  await assertGit(folder)
}

// Throws the reason why not, so a caller can ask for another folder
export const checkFolder = (
  typed: string,
  use: FolderUse,
): Promise<{ isRepository: boolean }> =>
  withFolderErrors(async () => {
    const root = toAbsolutePath(typed)
    const state = await inspectFolder(root)

    if (state.kind === 'inside-repository' || state.kind === 'not-a-folder') {
      throw refuse(REFUSALS[state.kind])
    }

    if (use === 'connect') {
      if (state.kind !== 'vault') throw refuse(NO_VAULT)

      await fs.access(root, fs.constants.R_OK | fs.constants.W_OK)
      // A broken one would stop the app on every page
      await readVaultConfig(root)
      await assertReady(root)
      return { isRepository: state.isRepository }
    }

    if (use === 'create') {
      if (state.kind === 'vault')
        throw refuse('That folder is a vault already.')
      if (state.kind !== 'new') throw refuse(REFUSALS[state.kind])

      await assertReady(root)
      return { isRepository: state.isRepository }
    }

    if ((await statOrNull(root)) && (await fs.readdir(root)).length > 0) {
      throw refuse(
        "That folder isn't empty. Choose an empty folder or a new one.",
      )
    }
    await assertReady(root)
    return { isRepository: false }
  })

// A `.gitignore` that was there can hide items, which Git then never saves
const assertNothingHidden = async (root: string): Promise<void> => {
  const needed = [
    CONFIG_PATH,
    ...[COLLECTIONS_DIR, ...Object.values(TYPE_DIRECTORIES)].map(
      (directory) => `${directory}/item.md`,
    ),
  ]

  if ((await createGitService(root).ignoredPaths(needed)).length > 0) {
    throw refuse(
      'The `.gitignore` in that folder hides files that a vault needs. Remove those lines, or choose an empty folder.',
    )
  }
}

// Git's own reason can hold a path, so it isn't shown
const commitSetup = async (root: string, paths: string[]): Promise<void> => {
  try {
    await commitPaths(root, paths, 'Set up the vault')
  } catch (error) {
    if (!(error instanceof GitError) || error.code !== 'GIT_FAILED') throw error
    throw new GitError(
      'GIT_FAILED',
      "The vault was made, but Git couldn't make its first commit. A commit hook or commit signing can cause this. Once that is fixed, set up the same folder again.",
    )
  }
}

export const createVault = (typed: string): Promise<void> =>
  withFolderErrors(async () => {
    const root = toAbsolutePath(typed)
    const { isRepository } = await checkFolder(root, 'create')

    await fs.mkdir(root, { recursive: true })
    if (!isRepository) await startRepository(root)
    await assertNothingHidden(root)

    const branch = (await currentBranch(root)) ?? undefined
    await writeNewFile(root, CONFIG_PATH, newVaultConfig(root, branch))
    await writeNewFile(root, GITIGNORE, vaultGitignore())
    // After a first try that failed, the user may have changed it
    await readVaultConfig(root)

    // The user's own `.gitignore` is theirs to commit
    const isOurs = (await readTextFile(root, GITIGNORE)) === vaultGitignore()
    // Without a commit, Sync has nothing to push and says "up to date"
    await commitSetup(root, isOurs ? [CONFIG_PATH, GITIGNORE] : [CONFIG_PATH])
    await saveVaultPath(root)
  })

export const connectVault = (
  typed: string,
  { startGit = false }: { startGit?: boolean } = {},
): Promise<void> =>
  withFolderErrors(async () => {
    const root = toAbsolutePath(typed)
    const { isRepository } = await checkFolder(root, 'connect')

    if (startGit && !isRepository) await startRepository(root)

    await saveVaultPath(root)
  })

export const cloneVault = (
  typedAddress: string,
  typed: string,
): Promise<{ kind: 'connected' | 'created' }> =>
  withFolderErrors(async () => {
    const address = toAddress(typedAddress)
    const root = toAbsolutePath(typed)
    await checkFolder(root, 'clone')

    await cloneRepository(address, root, await nearestExisting(root))

    const { kind } = await withCloneKept(() => inspectFolder(root))
    if (kind === 'vault') {
      await withCloneKept(() => connectVault(root))
      return { kind: 'connected' }
    }
    if (kind === 'new') {
      await withCloneKept(() => createVault(root))
      return { kind: 'created' }
    }

    throw refuse(
      'That repository was cloned, but it is not a vault, so DevVault does not use it. The folder is still there, and you can delete it.',
    )
  })

export const addRemote = (typed: string, address: string): Promise<void> =>
  withFolderErrors(async () => {
    const root = toAbsolutePath(typed)
    const state = await inspectFolder(root)

    // Also one that the user started Git for, before its first commit
    const isVault =
      state.kind === 'vault' ||
      (state.kind === 'new' && (await vaultFileExists(root, CONFIG_PATH)))

    if (!isVault) throw refuse(NO_VAULT)
    if (!state.isRepository) {
      throw new GitError('NOT_A_REPOSITORY', messageFor('NOT_A_REPOSITORY'))
    }

    await addOrigin(root, toAddress(address))
  })

// Or Git would change the remote of a repository around the vault
const assertOwnRepository = async (root: string): Promise<void> => {
  if (!(await isRepositoryTop(root))) {
    throw new GitError('NOT_A_REPOSITORY', messageFor('NOT_A_REPOSITORY'))
  }
}

export const changeRemote = (root: string, address: string): Promise<void> =>
  withFolderErrors(async () => {
    await assertOwnRepository(root)
    await changeRemoteAddress(root, toAddress(address))
  })

export const removeRemote = (root: string): Promise<void> =>
  withFolderErrors(async () => {
    await assertOwnRepository(root)
    await removeRemoteInUse(root)
  })

export const describeVault = (
  typed: string,
): Promise<{ isRepository: boolean; hasRemote: boolean }> =>
  withFolderErrors(async () => {
    const root = toAbsolutePath(typed)
    if (!(await isRepositoryTop(root))) {
      return { isRepository: false, hasRemote: false }
    }

    const remotes = await createGitService(root).remotes()
    return { isRepository: true, hasRemote: remotes.length > 0 }
  })
