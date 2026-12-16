import 'server-only'

import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'

// Security: no shell, path checked. See code-notes.md § Opening a file

// An opener runs these, not shows them: code-notes.md § Opening a file
const RUNNABLE_EXTENSIONS = new Set([
  '.app',
  '.command',
  '.tool',
  '.terminal',
  '.scpt',
  '.scptd',
  '.fileloc',
  '.inetloc',
  '.sh',
  '.run',
  '.appimage',
  '.desktop',
  '.exe',
  '.com',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.py',
  '.pyw',
  '.pyz',
  '.pyc',
  '.wsf',
  '.wsh',
  '.hta',
  '.scr',
  '.pif',
  '.cpl',
  '.msc',
  '.msi',
  '.lnk',
  '.url',
  '.reg',
  '.jar',
])

// `cmd` reads these even inside a file name, or splits it there
const WINDOWS_COMMAND_CHARACTERS = /[&^%;,=]/

const ANY_EXECUTE_BIT = 0o111

// The editor outlives the request, and unread output would block it
const SPAWN_OPTIONS = { detached: true, stdio: 'ignore' } as const

// Each command is written out: context/docs/code-notes.md § Opening a file
const spawnOpener = (target: string) => {
  switch (process.platform) {
    case 'darwin':
      return spawn('open', [target], SPAWN_OPTIONS)
    case 'win32':
      // The first argument is a window title, so it has to be there
      return spawn('cmd', ['/c', 'start', '', target], SPAWN_OPTIONS)
    case 'linux':
      return spawn('xdg-open', [target], SPAWN_OPTIONS)
    default:
      return null
  }
}

const refuse = (message: string): VaultError =>
  new VaultError('OPEN_FAILED', message)

// Checked on the real file, after links, as that is what opens
const checkOpenable = async (
  root: string,
  relativePath: string,
  target: string,
): Promise<void> => {
  let real: string
  try {
    real = await fs.realpath(target)
  } catch {
    throw refuse(`\`${relativePath}\` is no longer in your vault.`)
  }

  const inside = path.relative(await fs.realpath(root), real)
  const segments = inside.split(path.sep)
  if (segments[0] === '..' || path.isAbsolute(inside)) {
    throw refuse(`\`${relativePath}\` points outside your vault.`)
  }
  if (segments.includes('.git')) {
    throw refuse("DevVault doesn't open files inside `.git/`.")
  }

  const stat = await fs.stat(real)
  const isRunnable =
    stat.isDirectory() ||
    [target, real].some((file) =>
      RUNNABLE_EXTENSIONS.has(path.extname(file).toLowerCase()),
    ) ||
    (process.platform !== 'win32' && (stat.mode & ANY_EXECUTE_BIT) !== 0)
  if (isRunnable) {
    throw refuse(
      `Opening \`${relativePath}\` could run it, so DevVault doesn't. Open it yourself if you trust it.`,
    )
  }

  if (process.platform === 'win32' && WINDOWS_COMMAND_CHARACTERS.test(target)) {
    throw refuse(
      `DevVault can't open a path holding any of & ^ % ; , = on Windows. Open \`${relativePath}\` in your editor manually.`,
    )
  }
}

export const openInDefaultApp = async (
  root: string,
  relativePath: string,
): Promise<void> => {
  const target = resolveInVault(root, relativePath)
  await checkOpenable(root, relativePath, target)

  await new Promise<void>((resolve, reject) => {
    const child = spawnOpener(target)

    if (!child) {
      reject(
        new VaultError(
          'OPEN_FAILED',
          'DevVault cannot open files on this platform. Open the file in your editor manually.',
        ),
      )
      return
    }

    child.once('error', () => {
      reject(
        new VaultError(
          'OPEN_FAILED',
          'DevVault could not open that file. Open it in your editor manually.',
        ),
      )
    })

    // Lets the server exit while the editor is still open
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
