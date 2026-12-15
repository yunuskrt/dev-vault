import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mocked because it throws outside a request
const get = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ get }) }))

const { readItemListOptions } = await import('@/lib/item-list-options')

beforeEach(() => {
  get.mockReset()
})

describe('readItemListOptions', () => {
  it('takes the sort and the page from the address, the size from the cookie', async () => {
    get.mockImplementation((name) =>
      name === 'devvault-page-size' ? { name, value: '50' } : undefined,
    )

    await expect(
      readItemListOptions({ sort: 'pinned', page: '3', item: 'a' }),
    ).resolves.toEqual({ sort: 'pinned', page: 3, size: 50 })
  })

  it('starts on page 1 with 25 items, the last updated first', async () => {
    await expect(readItemListOptions({})).resolves.toEqual({
      sort: 'recent',
      page: 1,
      size: 25,
    })
  })
})
