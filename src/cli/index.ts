import { createOutput } from '@/cli/output'
import { runCli } from '@/cli/program'
import { createAsk } from '@/cli/questions'

const main = async (): Promise<void> => {
  const { stdin, stdout, stderr } = process
  const output = createOutput(stdout, stderr)

  // While Git works: it gets the signal too, and removes a half clone
  process.once('SIGINT', () => {
    // The cursor is behind the `^C` of the terminal
    stderr.write('\n')
    output.error('Stopped.')
    process.exit(1)
  })

  process.exitCode = await runCli(process.argv.slice(2), {
    ask:
      stdin.isTTY && stdout.isTTY
        ? createAsk({ input: stdin, output: stdout })
        : null,
    output,
  })
}

void main()
