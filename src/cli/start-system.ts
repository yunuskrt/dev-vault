import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import net from 'node:net'
import path from 'node:path'
import readline from 'node:readline'

import packageJson from '@/../package.json'
import { createAppLogFilter } from '@/cli/app-log'
import { findPackageRoot, isSourceCheckout } from '@/cli/package-root'
import type { AppFolder, AppProcess, StartSystem } from '@/cli/start'
import { stopApp } from '@/cli/stop-app'
import { runOpener } from '@/lib/opener'

const POLL_MS = 250

const nextBin = (root: string): string =>
  createRequire(path.join(root, 'package.json')).resolve('next/dist/bin/next')

// The folder with package.json, `.next` and `node_modules`
const findApp = async (): Promise<AppFolder> => {
  const root = await findPackageRoot(__dirname, packageJson.name)
  const hasBuild = await fs.access(path.join(root, '.next', 'BUILD_ID')).then(
    () => true,
    () => false,
  )
  return { root, hasBuild, isSourceCheckout: await isSourceCheckout(root) }
}

const isPortFree = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })

const launch: StartSystem['launch'] = ({ args, cwd, env }) => {
  // Without the CLI's own flags, which would change how Next loads its code
  const child = spawn(process.execPath, [nextBin(cwd), ...args], {
    cwd,
    env,
    // Its errors still show; its banner would repeat our line
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  const isShown = createAppLogFilter()
  readline.createInterface({ input: child.stderr }).on('line', (line) => {
    if (isShown(line)) process.stderr.write(`${line}\n`)
  })

  return {
    exited: new Promise((resolve) => {
      child.once('error', () => resolve(1))
      child.once('exit', (code) => resolve(code ?? 1))
    }),
    stop: () => stopApp(child),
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
  findApp,
  isPortFree,
  launch,
  waitUntilUp,
  openBrowser: async (url) => (await runOpener(url)) === 'opened',
  onInterrupt,
})
