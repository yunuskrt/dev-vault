import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import net from 'node:net'
import path from 'node:path'

import type { AppProcess, StartSystem } from '@/cli/start'
import { runOpener } from '@/lib/opener'

// The folder with package.json, `.next` and `node_modules`
const APP_ROOT = path.resolve(__dirname, '..', '..')

const POLL_MS = 250

const nextBin = (): string =>
  createRequire(path.join(APP_ROOT, 'package.json')).resolve(
    'next/dist/bin/next',
  )

const isPortFree = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })

const launch: StartSystem['launch'] = ({ args, cwd, env }) => {
  // Without the CLI's own flags, which would change how Next loads its code
  const child = spawn(process.execPath, [nextBin(), ...args], {
    cwd,
    env,
    // Its errors still show; its banner would repeat our line
    stdio: ['ignore', 'ignore', 'inherit'],
  })

  return {
    exited: new Promise((resolve) => {
      child.once('error', () => resolve(1))
      child.once('exit', (code) => resolve(code ?? 1))
    }),
    stop: () => child.kill('SIGINT'),
  }
}

const isAnswering = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(`${url}/api/ping`)
    return response.ok
  } catch {
    return false
  }
}

const waitUntilUp = async (url: string, app: AppProcess): Promise<boolean> => {
  let hasExited = false
  void app.exited.then(() => {
    hasExited = true
  })

  while (!hasExited) {
    if (await isAnswering(url)) return true
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
  return false
}

export const createStartSystem = (
  onInterrupt: StartSystem['onInterrupt'],
): StartSystem => ({
  appRoot: APP_ROOT,
  hasBuild: () =>
    fs.access(path.join(APP_ROOT, '.next', 'BUILD_ID')).then(
      () => true,
      () => false,
    ),
  isPortFree,
  launch,
  waitUntilUp,
  openBrowser: async (url) => (await runOpener(url)) === 'opened',
  onInterrupt,
})
