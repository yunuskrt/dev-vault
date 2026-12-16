import { spawn, type ChildProcess } from 'node:child_process'
import path from 'node:path'

import { PROJECT_ROOT } from './environment'

export type RunningApp = {
  url: string
  log: () => string
  stop: () => Promise<void>
}

const START_LIMIT_MS = 20_000
const STOP_LIMIT_MS = 5_000

const NEXT = path.join(PROJECT_ROOT, 'node_modules/next/dist/bin/next')

const stopProcess = (child: ChildProcess): Promise<void> =>
  new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve()
      return
    }

    const force = setTimeout(() => child.kill('SIGKILL'), STOP_LIMIT_MS)
    child.once('exit', () => {
      clearTimeout(force)
      resolve()
    })
    child.kill()
  })

// Needs a build. Port 0 is any free one, which Next.js then prints
export const startApp = async (env: NodeJS.ProcessEnv): Promise<RunningApp> => {
  const child = spawn(
    process.execPath,
    [NEXT, 'start', '-H', '127.0.0.1', '-p', '0'],
    { cwd: PROJECT_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const stop = () => stopProcess(child)
  let output = ''

  try {
    const url = await new Promise<string>((resolve, reject) => {
      const fail = (reason: string) =>
        reject(new Error(`The app didn't start: ${reason}\n${output}`))
      const limit = setTimeout(() => fail('too slow'), START_LIMIT_MS)

      const read = (chunk: Buffer) => {
        output += chunk.toString()
        const address = /Local:\s+(http:\S+)/.exec(output)
        if (!address || !output.includes('Ready in')) return

        clearTimeout(limit)
        resolve(address[1])
      }

      child.stdout.on('data', read)
      child.stderr.on('data', read)
      child.once('error', (error) => fail(error.message))
      child.once('exit', (code) => fail(`it ended with ${code}`))
    })

    return { url, log: () => output, stop }
  } catch (error) {
    await stop()
    throw error
  }
}
