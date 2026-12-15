import { describe, expect, it } from 'vitest'

import { paletteMessages } from '@/lib/command-palette/messages'

const done = (query: string) => ({
  status: 'done' as const,
  query,
  results: [],
})

describe('paletteMessages', () => {
  it('says nothing for an empty palette', () => {
    expect(paletteMessages({ status: 'idle' }, '', true)).toEqual({})
    expect(paletteMessages({ status: 'idle' }, '  ', true)).toEqual({})
  })

  it.each([true, false])(
    'puts a slow or failed search in its group (other rows: %s)',
    (hasRows) => {
      expect(paletteMessages({ status: 'slow' }, 'ab', hasRows)).toEqual({
        items: 'Searching…',
      })
      expect(
        paletteMessages(
          { status: 'error', message: 'No vault' },
          'ab',
          hasRows,
        ),
      ).toEqual({ items: 'No vault' })
    },
  )

  it('says that nothing matches only without a single row', () => {
    expect(paletteMessages(done('zz'), ' zz ', false)).toEqual({
      empty: 'Nothing matches "zz"',
    })
    expect(paletteMessages(done('zz'), 'zz', true)).toEqual({})
  })

  it("doesn't judge a query before its answer is there", () => {
    expect(paletteMessages(done('zz'), 'zzz', false)).toEqual({
      empty: 'Searching…',
    })
    expect(paletteMessages({ status: 'waiting' }, 'zz', false)).toEqual({})
  })

  it('asks for a second character, as items need two', () => {
    expect(paletteMessages({ status: 'idle' }, 'z', false)).toEqual({
      empty: 'Type at least 2 characters to search items',
    })
  })
})
