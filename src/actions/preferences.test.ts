import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mocked because it throws outside a request
const set = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ set }) }))

const { setPageSize } = await import('@/actions/preferences')

beforeEach(() => {
  set.mockClear()
})

describe('setPageSize', () => {
  it.each([25, 50, 100])('keeps %s for a year', async (size) => {
    await expect(setPageSize(size)).resolves.toEqual({
      success: true,
      data: size,
    })
    expect(set).toHaveBeenCalledExactlyOnceWith(
      'devvault-page-size',
      String(size),
      expect.objectContaining({ maxAge: 31_536_000 }),
    )
  })

  it.each([0, 24, 1000, '25', null, undefined, { size: 25 }])(
    'refuses %s and sets nothing',
    async (size) => {
      await expect(setPageSize(size)).resolves.toEqual({
        success: false,
        error: 'That page size is not in the list.',
      })
      expect(set).not.toHaveBeenCalled()
    },
  )
})
