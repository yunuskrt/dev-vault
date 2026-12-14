import { afterEach, describe, expect, it, vi } from 'vitest'

import { MAX_HIGHLIGHT_LENGTH, highlightCode } from '@/lib/highlighter'

const CODE = 'const a = 1\n\nconst b = "<b>"'

describe('highlightCode', () => {
  it('colours the code for both themes and keeps the text', async () => {
    const lines = await highlightCode(CODE, 'typescript')

    expect(
      lines?.map((line) => line.map(({ text }) => text).join('')).join('\n'),
    ).toBe(CODE)
    expect(lines?.[0][0].style).toEqual({
      '--shiki-light': expect.stringMatching(/^#/),
      '--shiki-dark': expect.stringMatching(/^#/),
    })
  })

  it.each(['tsx', 'sh', 'yml', 'TypeScript'])(
    'knows %s as it is written in the vault',
    async (language) => {
      await expect(highlightCode('a', language)).resolves.not.toBeNull()
    },
  )

  // `constructor` is on every object, so a plain lookup would find it
  it.each(['nope', 'text', '', 'constructor'])(
    'returns null for %j, which Shiki has no grammar for',
    async (language) => {
      await expect(highlightCode('a', language)).resolves.toBeNull()
    },
  )

  it('leaves very long code plain', async () => {
    const code = 'a'.repeat(MAX_HIGHLIGHT_LENGTH + 1)

    await expect(highlightCode(code, 'typescript')).resolves.toBeNull()
  })
})

describe('a failed download', () => {
  afterEach(() => {
    vi.doUnmock('shiki/themes')
    vi.resetModules()
  })

  it('is tried again with the next item', async () => {
    vi.resetModules()
    vi.doMock('shiki/themes', () => {
      throw new Error('offline')
    })
    const fresh = await import('@/lib/highlighter')
    await expect(fresh.highlightCode('a', 'typescript')).rejects.toThrow()

    vi.doUnmock('shiki/themes')
    await expect(fresh.highlightCode('a', 'typescript')).resolves.not.toBeNull()
  })
})
