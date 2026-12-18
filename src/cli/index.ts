import { createInterrupts } from '@/cli/interrupts'
import { createMcpSystem } from '@/cli/mcp-system'
import { createOutput, ignoreClosedPipe } from '@/cli/output'
import { runCli } from '@/cli/program'
import { createAsk } from '@/cli/questions'
import { createStartSystem } from '@/cli/start-system'
import { loadSettingsEnv } from '@/lib/vault/settings-env'

const main = async (): Promise<void> => {
  const { stdin, stdout, stderr } = process
  ignoreClosedPipe(stdout)
  ignoreClosedPipe(stderr)
  const output = createOutput(stdout, stderr)
  // Before any command reads DEVVAULT_PATH; `start` passes it to the app
  const { warning } = loadSettingsEnv()
  if (warning) output.warning(warning)
  // `start` stops the app itself, and calls that a normal end
  const interrupts = createInterrupts()

  // While Git works: it gets the signal too, and removes a half clone
  process.on('SIGINT', () => {
    const outcome = interrupts.receive()
    if (outcome === 'repeat') return
    // The cursor is behind the `^C` of the terminal
    stderr.write('\n')
    if (outcome === 'stopping') return
    output.error('Stopped.')
    process.exit(1)
  })

  process.exitCode = await runCli(process.argv.slice(2), {
    ask:
      stdin.isTTY && stdout.isTTY
        ? createAsk({ input: stdin, output: stdout })
        : null,
    output,
    startSystem: createStartSystem(interrupts.setHandler),
    mcpSystem: createMcpSystem(interrupts.setHandler),
  })
}

void main()
