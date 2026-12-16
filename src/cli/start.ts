import type { Output } from '@/cli/output'
import { UsageError } from '@/cli/init'
import { VaultError } from '@/lib/errors'
import { toShownPath } from '@/lib/filesystem/paths'
import { isVaultPathSetByHand, resolveVaultPath } from '@/lib/vault/config'

export type StartOptions = { port: string; open: boolean }

export type AppProcess = {
  // Its exit code, or 1 when a signal ended it
  exited: Promise<number>
  stop: () => void
}

// Everything that touches the computer, so tests can pass in their own
export type StartSystem = {
  appRoot: string
  hasBuild: () => Promise<boolean>
  isPortFree: (port: number) => Promise<boolean>
  launch: (command: {
    args: string[]
    cwd: string
    env: NodeJS.ProcessEnv
  }) => AppProcess
  // False when the app exits first, such as after Ctrl+C
  waitUntilUp: (url: string, app: AppProcess) => Promise<boolean>
  openBrowser: (url: string) => Promise<boolean>
  onInterrupt: (handler: () => void) => void
}

export type StartTools = { output: Output; system: StartSystem }

// Only this computer: the app refuses other hosts (src/proxy.ts)
const HOST = '127.0.0.1'

const toPort = (typed: string): number => {
  const port = Number(typed)
  if (!/^\d+$/.test(typed) || port < 1 || port > 65_535) {
    throw new UsageError(
      `"${typed}" is not a port. Use a whole number from 1 to 65535, such as --port 3000.`,
    )
  }
  return port
}

// The app shows its own setup screen, so only a line about it here
const describeVault = async (output: Output): Promise<void> => {
  try {
    const root = await resolveVaultPath()
    const from = isVaultPathSetByHand() ? ', from DEVVAULT_PATH' : ''
    output.info(`Vault: ${toShownPath(root)}${from}`)
  } catch (error) {
    if (!(error instanceof VaultError)) throw error
    if (error.code === 'VAULT_PATH_UNSET') {
      output.info('No vault is set up yet. DevVault will ask for one.')
    } else {
      output.warning(error.message)
    }
  }
}

export const start = async (
  options: StartOptions,
  { output, system }: StartTools,
): Promise<number> => {
  const port = toPort(options.port)

  if (!(await system.hasBuild())) {
    throw new UsageError(
      "DevVault isn't built yet. Run `npm run build` in the project folder, then run this again.",
    )
  }
  if (!(await system.isPortFree(port))) {
    throw new UsageError(
      `Port ${port} is in use, maybe by DevVault itself. Use --port to choose another.`,
    )
  }

  await describeVault(output)

  const app = system.launch({
    args: ['start', '-H', HOST, '-p', String(port)],
    cwd: system.appRoot,
    env: process.env,
  })
  let isStopping = false
  system.onInterrupt(() => {
    isStopping = true
    app.stop()
  })

  const url = `http://${HOST}:${port}`
  if (await system.waitUntilUp(url, app)) {
    output.success(`DevVault is running at ${url}. Press Ctrl+C to stop.`)
    if (options.open && !(await system.openBrowser(url))) {
      output.warning(`Could not open a browser. Open ${url} yourself.`)
    }
  }

  const code = await app.exited
  if (isStopping) {
    output.info('DevVault stopped.')
    return 0
  }
  output.error('DevVault stopped on its own. Its message is above.')
  return code === 0 ? 1 : code
}
