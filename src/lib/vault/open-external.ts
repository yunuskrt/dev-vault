import 'server-only'

import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'

// Security: no shell, path checked. See code-notes.md § Opening a file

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

export const openInDefaultApp = async (
  root: string,
  relativePath: string,
): Promise<void> => {
  const target = resolveInVault(root, relativePath)

  try {
    await fs.access(target)
  } catch {
    throw new VaultError(
      'OPEN_FAILED',
      `\`${relativePath}\` is no longer in your vault.`,
    )
  }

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
