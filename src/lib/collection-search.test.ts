import { describe, expect, it } from 'vitest'

import {
  foldForSearch,
  searchCollections,
  sortCollectionOptions,
} from '@/lib/collection-search'

const option = (name: string) => ({ id: name.toLowerCase(), name })

const OPTIONS = [
  option('React Patterns'),
  option('İstanbul Notes'),
  option('Işık'),
  option('Görevler'),
  option('DevOps'),
]

const names = (query: string) =>
  searchCollections(OPTIONS, query).map(({ name }) => name)

describe('foldForSearch', () => {
  it('lowers every capital, the Turkish ones too', () => {
    expect(foldForSearch('İSTANBUL')).toBe('istanbul')
    expect(foldForSearch('IŞIK')).toBe('isik')
    expect(foldForSearch('ışık')).toBe('isik')
    expect(foldForSearch('  Görevler ')).toBe('gorevler')
  })
})

describe('searchCollections', () => {
  it('ignores letter case and accents', () => {
    expect(names('react')).toEqual(['React Patterns'])
    expect(names('PATTERN')).toEqual(['React Patterns'])
    expect(names('istanbul')).toEqual(['İstanbul Notes'])
    expect(names('ISIK')).toEqual(['Işık'])
    expect(names('görev')).toEqual(['Görevler'])
    expect(names('gorev')).toEqual(['Görevler'])
  })

  it('gives every collection for an empty search, and none for no match', () => {
    expect(names('  ')).toHaveLength(OPTIONS.length)
    expect(names('kubernetes')).toEqual([])
  })
})

describe('sortCollectionOptions', () => {
  it('sorts by name, as Turkish does, whatever the letter case', () => {
    const sorted = sortCollectionOptions([
      option('devOps'),
      option('Çay'),
      option('Ağ'),
      option('cache'),
    ])

    expect(sorted.map(({ name }) => name)).toEqual([
      'Ağ',
      'cache',
      'Çay',
      'devOps',
    ])
  })
})
