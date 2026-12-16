import { describe, expect, it, vi } from 'vitest'

import { createInterrupts, REPEAT_WINDOW_MS } from '@/cli/interrupts'

const makeClock = () => {
  let time = 10_000
  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms
    },
  }
}

describe('createInterrupts', () => {
  it('exits at once when no command stops itself', () => {
    const interrupts = createInterrupts(makeClock().now)

    expect(interrupts.receive()).toBe('exit')
  })

  it('lets the command stop on the first Ctrl+C', () => {
    const stop = vi.fn()
    const interrupts = createInterrupts(makeClock().now)
    interrupts.setHandler(stop)

    expect(interrupts.receive()).toBe('stopping')
    expect(stop).toHaveBeenCalledOnce()
  })

  it('counts the same Ctrl+C passed on twice as one', () => {
    const clock = makeClock()
    const stop = vi.fn()
    const interrupts = createInterrupts(clock.now)
    interrupts.setHandler(stop)

    interrupts.receive()
    clock.advance(REPEAT_WINDOW_MS - 1)

    expect(interrupts.receive()).toBe('repeat')
    expect(stop).toHaveBeenCalledOnce()
  })

  it('exits at once on a later Ctrl+C, if the app hangs', () => {
    const clock = makeClock()
    const stop = vi.fn()
    const interrupts = createInterrupts(clock.now)
    interrupts.setHandler(stop)

    interrupts.receive()
    clock.advance(REPEAT_WINDOW_MS)

    expect(interrupts.receive()).toBe('exit')
    expect(stop).toHaveBeenCalledOnce()
  })
})
