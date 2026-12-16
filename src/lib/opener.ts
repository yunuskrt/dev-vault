import 'server-only'

import { spawn } from 'node:child_process'

// Security: no shell. See code-notes.md § Opening a file

// The opened app outlives us, and unread output would block it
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

export type OpenerResult = 'opened' | 'unsupported' | 'failed'

// The system's default app for a file or an address
export const runOpener = (target: string): Promise<OpenerResult> =>
  new Promise((resolve) => {
    const child = spawnOpener(target)
    if (!child) {
      resolve('unsupported')
      return
    }

    child.once('error', () => resolve('failed'))
    // Lets this process exit while the opened app keeps running
    child.once('spawn', () => {
      child.unref()
      resolve('opened')
    })
  })
