type Child = {
  exitCode: number | null
  signalCode: string | null
  kill: (signal: NodeJS.Signals) => boolean
  once: (event: 'exit', listener: () => void) => unknown
}

// Long enough for Next to finish; a browser tab can hold it forever
export const STOP_GRACE_MS = 5_000

const hasExited = (child: Child): boolean =>
  child.exitCode !== null || child.signalCode !== null

// Next waits for open connections when it stops, such as a tab's
export const stopApp = (child: Child, graceMs = STOP_GRACE_MS): void => {
  if (hasExited(child)) return
  // Windows: the console told it already, and kill() would cut off a save
  if (process.platform !== 'win32') child.kill('SIGINT')
  const timer = setTimeout(() => {
    if (!hasExited(child)) child.kill('SIGKILL')
  }, graceMs)
  child.once('exit', () => clearTimeout(timer))
}
