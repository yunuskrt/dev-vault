export type InterruptOutcome = 'stopping' | 'repeat' | 'exit'

export type Interrupts = {
  setHandler: (handler: () => void) => void
  receive: () => InterruptOutcome
}

// The terminal and npm both pass on one Ctrl+C, a moment apart
export const REPEAT_WINDOW_MS = 1000

export const createInterrupts = (now: () => number = Date.now): Interrupts => {
  let handler: (() => void) | null = null
  let stoppedAt: number | null = null

  return {
    setHandler: (next) => {
      handler = next
    },
    receive: () => {
      const time = now()
      if (stoppedAt !== null) {
        return time - stoppedAt < REPEAT_WINDOW_MS ? 'repeat' : 'exit'
      }
      if (!handler) return 'exit'
      stoppedAt = time
      handler()
      return 'stopping'
    },
  }
}
