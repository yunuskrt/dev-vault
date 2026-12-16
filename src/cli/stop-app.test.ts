import { EventEmitter } from 'node:events'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { STOP_GRACE_MS, stopApp } from '@/cli/stop-app'

// Stops on a signal only when `isStubborn` is false, as Next with no tab
const makeChild = ({ isStubborn }: { isStubborn: boolean }) => {
  const events = new EventEmitter()
  const signals: string[] = []
  const child = {
    exitCode: null as number | null,
    signalCode: null as string | null,
    kill: (signal: NodeJS.Signals) => {
      signals.push(signal)
      if (isStubborn && signal === 'SIGINT') return true
      child.signalCode = signal
      events.emit('exit')
      return true
    },
    once: (event: 'exit', listener: () => void) => events.once(event, listener),
  }
  return { child, signals }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('stopApp', () => {
  it('asks once, and leaves an app that stops alone', () => {
    const { child, signals } = makeChild({ isStubborn: false })

    stopApp(child)
    vi.advanceTimersByTime(STOP_GRACE_MS * 2)

    expect(signals).toEqual(['SIGINT'])
  })

  it('ends an app that an open connection keeps running', () => {
    const { child, signals } = makeChild({ isStubborn: true })

    stopApp(child)
    vi.advanceTimersByTime(STOP_GRACE_MS - 1)
    expect(signals).toEqual(['SIGINT'])

    vi.advanceTimersByTime(1)
    expect(signals).toEqual(['SIGINT', 'SIGKILL'])
  })

  it('sends nothing to an app that has already stopped', () => {
    const { child, signals } = makeChild({ isStubborn: false })
    child.exitCode = 0

    stopApp(child)
    vi.advanceTimersByTime(STOP_GRACE_MS)

    expect(signals).toEqual([])
  })
})
