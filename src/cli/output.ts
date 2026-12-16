export type Output = {
  info: (text: string) => void
  success: (text: string) => void
  // Both go to stderr, so they still show when the rest goes to a file
  warning: (text: string) => void
  error: (text: string) => void
}

type Stream = { isTTY?: boolean; write: (text: string) => unknown }

const COLORS = { green: 32, yellow: 33, red: 31 } as const

const paint = (
  stream: Stream,
  color: keyof typeof COLORS,
  text: string,
): string =>
  stream.isTTY && !process.env.NO_COLOR
    ? `\u001b[${COLORS[color]}m${text}\u001b[39m`
    : text

type ErrorSource = {
  on: (event: 'error', listener: (error: NodeJS.ErrnoException) => void) => void
}

// A reader that closes early, such as `head`, ends the output, not the run
export const ignoreClosedPipe = (stream: ErrorSource): void => {
  stream.on('error', (error) => {
    if (error.code !== 'EPIPE') throw error
  })
}

export const createOutput = (stdout: Stream, stderr: Stream): Output => ({
  info: (text) => stdout.write(`${text}\n`),
  success: (text) => stdout.write(`${paint(stdout, 'green', '✓')} ${text}\n`),
  warning: (text) => stderr.write(`${paint(stderr, 'yellow', '!')} ${text}\n`),
  error: (text) => stderr.write(`${paint(stderr, 'red', '✗')} ${text}\n`),
})
