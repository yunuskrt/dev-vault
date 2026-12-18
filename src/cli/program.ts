import { Command, CommanderError, Option } from 'commander'

import packageJson from '@/../package.json'
import { init, UsageError, type InitOptions } from '@/cli/init'
import { mcp, type McpSystem } from '@/cli/mcp'
import type { Output } from '@/cli/output'
import { CancelledError, type Ask } from '@/cli/questions'
import { start, type StartOptions, type StartSystem } from '@/cli/start'
import { sync, type SyncOptions } from '@/cli/sync'
import { forget, use, vaults } from '@/cli/vaults'
import { VaultError } from '@/lib/errors'
import { describeForLog, GitError, redactCredentials } from '@/lib/git/errors'

// Each system only for its own command, which fails without one
export type Tools = {
  ask: Ask | null
  output: Output
  startSystem?: StartSystem
  mcpSystem?: McpSystem
}

const NO_GIT =
  'Git is not installed. On a Mac, run `xcode-select --install`. Otherwise, get it from https://git-scm.com/downloads. Then run this again.'

const messageOf = (error: unknown): string => {
  if (error instanceof GitError && error.code === 'GIT_NOT_INSTALLED') {
    return NO_GIT
  }
  if (
    error instanceof VaultError ||
    error instanceof GitError ||
    error instanceof UsageError
  ) {
    return error.message
  }
  if (error instanceof CancelledError) return 'Stopped.'
  return `Something went wrong: ${describeForLog(error)}`
}

// A command that ends on its own code, such as `start`, sets it here
type ExitCode = { value: number }

const createProgram = (tools: Tools, exitCode: ExitCode): Command => {
  const { output } = tools
  // Copied to each command, so it has to come before them
  const program = new Command('devvault')
    .description('Your developer knowledge, in a Git repository of your own.')
    .version(packageJson.version)
    .exitOverride()
    .configureOutput({
      writeOut: (text) => output.info(text.trimEnd()),
      // It repeats what was typed, such as an address with a token
      writeErr: (text) => output.error(redactCredentials(text.trimEnd())),
      outputError: (text, write) => write(text.replace(/^error: /, '')),
    })

  program
    .command('init')
    .description(
      'Create a vault, connect one, or clone it, and use it on this computer. Asks for what it needs when no folder is given.',
    )
    .argument('[folder]', 'where the vault is, or where to create it')
    .addOption(
      new Option(
        '--remote <address>',
        'an empty Git repository to sync with',
      ).conflicts('clone'),
    )
    .option('--clone <address>', 'clone the vault from this Git address')
    .action(
      (folder: string | undefined, options: Omit<InitOptions, 'folder'>) =>
        init({ folder, ...options }, tools),
    )

  program
    .command('start')
    .description(
      'Run DevVault on this computer and open it in your browser. Ctrl+C stops it.',
    )
    .option('-p, --port <port>', 'the port to run on', '3000')
    .option('--no-open', "don't open a browser")
    .action(async (options: StartOptions) => {
      if (!tools.startSystem) throw new Error('No way to start the app.')
      exitCode.value = await start(options, {
        output,
        system: tools.startSystem,
      })
    })

  program
    .command('sync')
    .description(
      "Commit DevVault's changes, then pull and push them, as Sync in the app does.",
    )
    .option('-m, --message <text>', 'the commit message')
    .action(async (options: SyncOptions) => {
      exitCode.value = await sync(options, { output })
    })

  program
    .command('vaults')
    .description('List the vaults on this computer; * marks the open one.')
    .action(async () => {
      exitCode.value = await vaults({ output })
    })

  program
    .command('use')
    .description(
      'Open another vault from the list. A running DevVault follows on its next page.',
    )
    .argument('<vault>', 'its name, or its folder')
    .action(async (target: string) => {
      exitCode.value = await use(target, { output })
    })

  program
    .command('forget')
    .description(
      'Take a vault off the list. Its folder and files stay where they are.',
    )
    .argument('<vault>', 'its name, or its folder')
    .action(async (target: string) => {
      exitCode.value = await forget(target, { output })
    })

  program
    .command('mcp')
    .description(
      'Let AI tools on this computer search, read and save vault items. An AI tool runs this; the README shows how to add it.',
    )
    .action(async () => {
      if (!tools.mcpSystem) throw new Error('No way to serve AI tools.')
      exitCode.value = await mcp({ output, system: tools.mcpSystem })
    })

  return program
}

// Returns the exit code. `args` is what the user typed after `devvault`
export const runCli = async (args: string[], tools: Tools): Promise<number> => {
  const exitCode: ExitCode = { value: 0 }
  const program = createProgram(tools, exitCode)

  if (args.length === 0) {
    tools.output.info(program.helpInformation().trimEnd())
    return 0
  }

  try {
    await program.parseAsync(args, { from: 'user' })
    return exitCode.value
  } catch (error) {
    // Commander has already said what is wrong
    if (error instanceof CommanderError) return error.exitCode

    tools.output.error(messageOf(error))
    return 1
  }
}
