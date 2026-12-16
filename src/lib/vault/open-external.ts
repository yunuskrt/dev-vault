import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'
import { runOpener } from '@/lib/opener'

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

  const result = await runOpener(target)
  if (result === 'unsupported') {
    throw new VaultError(
      'OPEN_FAILED',
      'DevVault cannot open files on this platform. Open the file in your editor manually.',
    )
  }
  if (result === 'failed') {
    throw new VaultError(
      'OPEN_FAILED',
      'DevVault could not open that file. Open it in your editor manually.',
    )
  }
}
