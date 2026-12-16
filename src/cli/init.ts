import type { Output } from '@/cli/output'
import { confirm, type Ask } from '@/cli/questions'
import { VaultError } from '@/lib/errors'
import { toAbsolutePath } from '@/lib/filesystem/paths'
import { GitError, redactCredentials } from '@/lib/git/errors'
import { toAddress } from '@/lib/git/setup'
import type { GitErrorCode } from '@/lib/git/types'
import { isVaultPathSetByHand } from '@/lib/vault/config'
import { readSettings } from '@/lib/vault/settings'
import {
  addRemote,
  checkFolder,
  cloneVault,
  connectVault,
  createVault,
  describeVault,
  inspectFolder,
  type FolderUse,
} from '@/lib/vault/setup'

export type InitOptions = { folder?: string; remote?: string; clone?: string }

// Without `ask` there is nobody to answer, so it fails instead of waiting
export type InitTools = { ask: Ask | null; output: Output }

type QuestionTools = { ask: Ask; output: Output }

export class UsageError extends Error {}

// What is left for the user to do in the app
type Todo = 'push' | 'commit' | null

const DEFAULT_FOLDER = '~/devvault'

const CHOICES = new Map<string, FolderUse>([
  ['1', 'create'],
  ['2', 'connect'],
  ['3', 'clone'],
])

// Only another answer, or a login that the user repairs meanwhile, helps
const ADDRESS_ERRORS: readonly GitErrorCode[] = [
  'ADDRESS_INVALID',
  'REMOTE_NOT_EMPTY',
  'AUTH_FAILED',
  'REMOTE_UNREACHABLE',
  'TIMEOUT',
]

const isFolderError = (error: unknown): error is VaultError =>
  error instanceof VaultError &&
  (error.code === 'FOLDER_REFUSED' || error.code === 'CONFIG_INVALID')

const isAddressError = (error: unknown): error is GitError =>
  error instanceof GitError && ADDRESS_ERRORS.includes(error.code)

const isWindows = process.platform === 'win32'

const SAFE_IN_SHELL = isWindows ? /^[\w@+=:,./\\-]+$/ : /^[\w@%+=:,./-]+$/

// For a command that the user copies
const quoted = (text: string): string => {
  if (SAFE_IN_SHELL.test(text)) return text
  return isWindows ? `"${text}"` : `'${text.replaceAll("'", "'\\''")}'`
}

// The same question again, with the reason, until the answer works
const untilAccepted = async <T>(
  output: Output,
  isWrongAnswer: (error: unknown) => error is Error,
  attempt: () => Promise<T>,
): Promise<T> => {
  for (;;) {
    try {
      return await attempt()
    } catch (error) {
      if (!isWrongAnswer(error)) throw error
      output.error(error.message)
    }
  }
}

const withLoginAdvice = async <T>(
  address: string,
  task: () => Promise<T>,
): Promise<T> => {
  try {
    return await task()
  } catch (error) {
    const isLogin =
      error instanceof GitError &&
      ['AUTH_FAILED', 'REMOTE_UNREACHABLE', 'TIMEOUT'].includes(error.code)
    if (!isLogin) throw error

    const command = `git ls-remote ${quoted(redactCredentials(address))}`
    throw new GitError(
      error.code,
      `${error.message} To see what Git says, run \`${command}\`.`,
    )
  }
}

const reportSaved = (
  output: Output,
  what: string,
  root: string,
  previous: string | undefined,
): void => {
  output.success(`${what} ${root}`)
  output.success(
    previous && previous !== root
      ? `DevVault will use it from now on, instead of ${previous}. Nothing in that one was changed`
      : 'DevVault will use it from now on',
  )

  if (isVaultPathSetByHand()) {
    output.warning(
      '`DEVVAULT_PATH` is set, and it wins over the vault that was just saved. Remove it from `.env.local` or your shell to use this one.',
    )
  }
}

const clone = async (
  output: Output,
  typed: string,
  root: string,
  previous: string | undefined,
): Promise<Todo> => {
  const address = toAddress(typed)
  output.info('Cloning…')
  const { kind } = await withLoginAdvice(address, () =>
    cloneVault(address, root),
  )

  const isNew = kind === 'created'
  reportSaved(
    output,
    isNew ? 'Cloned it, and created a vault in' : 'Cloned the vault into',
    root,
    previous,
  )
  return isNew ? 'push' : null
}

const connectRemote = (root: string, address: string): Promise<void> =>
  withLoginAdvice(address, () => addRemote(root, address))

const reportRemote = (output: Output): void =>
  output.success('Sync will use that repository')

const reportNext = async (
  output: Output,
  root: string,
  todo: Todo,
): Promise<void> => {
  const { isRepository, hasRemote } = await describeVault(root)
  let next = 'Next: start DevVault.'

  if (!isRepository) {
    output.warning(
      `This vault isn't in Git, so it has no history and can't sync. To start Git, run \`git init -b main ${quoted(root)}\`.`,
    )
  } else if (todo === 'commit') {
    next = 'Next: start DevVault, and commit your items.'
  } else if (!hasRemote) {
    next = `Next: start DevVault. To sync with another computer, make an empty repository on your Git host and run:\n  devvault init ${quoted(root)} --remote <address>`
  } else if (todo === 'push') {
    next = 'Next: start DevVault, and click Sync to push the vault.'
  }

  output.info(`\n${next}`)
}

const initWithArguments = async (
  root: string,
  options: InitOptions,
  output: Output,
): Promise<void> => {
  const { vaultPath: previous } = await readSettings()
  // A wrong one must show before anything is made
  const remote =
    options.remote === undefined ? undefined : toAddress(options.remote)

  if (options.clone !== undefined) {
    const todo = await clone(output, options.clone, root, previous)
    return reportNext(output, root, todo)
  }

  const isNew = (await inspectFolder(root)).kind !== 'vault'
  if (isNew) {
    await createVault(root)
    reportSaved(output, 'Created a vault in', root, previous)
    if (remote !== undefined) await connectRemote(root, remote)
  } else {
    await checkFolder(root, 'connect')
    // Before the path is saved, so a failure keeps the old vault in use
    if (remote !== undefined) await connectRemote(root, remote)
    await connectVault(root)
    reportSaved(output, 'Connected the vault in', root, previous)
  }

  if (remote !== undefined) reportRemote(output)
  const hasToPush = isNew || remote !== undefined
  return reportNext(output, root, hasToPush ? 'push' : null)
}

const askUse = async ({ ask, output }: QuestionTools): Promise<FolderUse> => {
  output.info(
    [
      'Where is your vault?',
      '  1  Create a new one',
      '  2  Use a folder on this computer',
      '  3  Clone it from a Git address',
    ].join('\n'),
  )

  for (;;) {
    const use = CHOICES.get((await ask('Choose 1, 2 or 3 [1]: ')) || '1')
    if (use) return use
    output.error('That is not one of the choices.')
  }
}

const askFolder = (
  { ask, output }: QuestionTools,
  asked: FolderUse,
): Promise<{ root: string; use: FolderUse; isRepository: boolean }> =>
  untilAccepted(output, isFolderError, async () => {
    const typed = await ask(`Folder [${DEFAULT_FOLDER}]: `)
    const root = toAbsolutePath(typed || DEFAULT_FOLDER)

    const isVault = (await inspectFolder(root)).kind === 'vault'
    const use = asked === 'create' && isVault ? 'connect' : asked
    const { isRepository } = await checkFolder(root, use)
    if (use === asked) return { root, use, isRepository }

    const isWanted = await confirm(
      ask,
      output,
      'That folder is a vault already. Use it as it is?',
      true,
    )
    if (isWanted) return { root, use, isRepository }
    throw new VaultError('FOLDER_REFUSED', 'Choose another folder, then.')
  })

const askRemote = ({ ask, output }: QuestionTools): Promise<string> =>
  untilAccepted(output, isAddressError, async () => {
    const typed = await ask(
      'Git address of an empty repository, to sync with (Enter to skip): ',
    )
    return typed && toAddress(typed)
  })

const createWithRemote = async (
  tools: QuestionTools,
  root: string,
  previous: string | undefined,
): Promise<void> => {
  let address = await askRemote(tools)
  await createVault(root)
  reportSaved(tools.output, 'Created a vault in', root, previous)

  while (address) {
    try {
      await connectRemote(root, address)
      return reportRemote(tools.output)
    } catch (error) {
      if (!isAddressError(error)) throw error
      tools.output.error(error.message)
      address = await askRemote(tools)
    }
  }
}

const initWithQuestions = async (tools: QuestionTools): Promise<void> => {
  const { ask, output } = tools
  const { vaultPath: previous } = await readSettings()
  const { root, use, isRepository } = await askFolder(
    tools,
    await askUse(tools),
  )

  if (previous && previous !== root) {
    const question = `DevVault uses the vault in ${previous} now. Change to this one?`
    if (!(await confirm(ask, output, question, false))) {
      output.info('Nothing was changed.')
      return
    }
  }

  if (use === 'clone') {
    const todo = await untilAccepted(output, isAddressError, async () =>
      clone(output, await ask('Git address to clone: '), root, previous),
    )
    return reportNext(output, root, todo)
  }

  if (use === 'create') {
    await createWithRemote(tools, root, previous)
    return reportNext(output, root, 'push')
  }

  const startGit =
    !isRepository &&
    (await confirm(
      ask,
      output,
      "This vault isn't in Git, so it has no history and can't sync. Start Git in it?",
      true,
    ))
  await connectVault(root, { startGit })
  reportSaved(output, 'Connected the vault in', root, previous)
  return reportNext(output, root, startGit ? 'commit' : null)
}

export const init = async (
  options: InitOptions,
  { ask, output }: InitTools,
): Promise<void> => {
  const { folder, remote, clone: source } = options

  // An empty one, such as an unset variable, would mean this very folder
  if (folder?.trim()) {
    return initWithArguments(toAbsolutePath(folder.trim()), options, output)
  }

  const hasArguments = [folder, remote, source].some(
    (value) => value !== undefined,
  )
  if (hasArguments || !ask) {
    throw new UsageError(
      'Name the folder of your vault, for example `devvault init ~/devvault`. `devvault init --help` shows more.',
    )
  }

  return initWithQuestions({ ask, output })
}
