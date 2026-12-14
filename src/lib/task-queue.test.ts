import { afterEach, describe, expect, it, vi } from 'vitest'

import { createTaskQueue } from '@/lib/task-queue'

afterEach(() => {
  createTaskQueue('test').clear()
})

describe('createTaskQueue', () => {
  it('is one queue for two copies of the code', async () => {
    // Next.js loads pages and route handlers as two copies
    vi.resetModules()
    const copy = await import('@/lib/task-queue')
    expect(copy.createTaskQueue).not.toBe(createTaskQueue)

    const order: string[] = []
    await Promise.all([
      createTaskQueue('test').enqueue('/vault', async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
        order.push('slow')
      }),
      copy.createTaskQueue('test').enqueue('/vault', async () => {
        order.push('fast')
      }),
    ])

    expect(order).toEqual(['slow', 'fast'])
  })

  it('never makes one queue wait for another', async () => {
    // Creating an item waits for Git inside its own queue
    const result = await createTaskQueue('test').enqueue('/vault', () =>
      createTaskQueue('other').enqueue('/vault', async () => 'done'),
    )

    expect(result).toBe('done')
  })
})
