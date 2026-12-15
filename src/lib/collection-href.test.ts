import { describe, expect, it } from 'vitest'

import {
  collectionHref,
  collectionIdFromParam,
  collectionIdFromPath,
  isCollectionPage,
} from '@/lib/collection-href'

describe('collectionHref', () => {
  it('encodes a space, a slash and letters outside ASCII', () => {
    expect(collectionHref('react-patterns')).toBe('/collections/react-patterns')
    expect(collectionHref('my notes')).toBe('/collections/my%20notes')
    expect(collectionHref('görevler')).toBe('/collections/g%C3%B6revler')
    expect(collectionHref('a/b?c')).toBe('/collections/a%2Fb%3Fc')
  })
})

describe('collectionIdFromParam', () => {
  it('gives back the id that the link held', () => {
    for (const id of [
      'react-patterns',
      'my notes',
      'görevler',
      'a/b?c',
      '50%',
    ]) {
      const param = collectionHref(id).slice('/collections/'.length)
      expect(collectionIdFromParam(param)).toBe(id)
    }
  })

  it('keeps a param that is not valid encoding', () => {
    expect(collectionIdFromParam('100%')).toBe('100%')
  })
})

describe('isCollectionPage', () => {
  it('knows the page by its id, encoded or not', () => {
    for (const id of ['react-patterns', 'my notes', 'görevler', 'a/b?c#d&e']) {
      expect(isCollectionPage(collectionHref(id), id)).toBe(true)
    }
    expect(isCollectionPage('/collections/my notes', 'my notes')).toBe(true)
    expect(isCollectionPage('/collections/görevler', 'görevler')).toBe(true)
  })

  it('tells it from another page', () => {
    expect(isCollectionPage('/collections/devops', 'dev')).toBe(false)
    expect(isCollectionPage('/collections', 'devops')).toBe(false)
    expect(isCollectionPage('/items/devops', 'devops')).toBe(false)
  })
})

describe('collectionIdFromPath', () => {
  it('gives the id of a collection page, and null elsewhere', () => {
    expect(collectionIdFromPath(collectionHref('my notes'))).toBe('my notes')
    expect(collectionIdFromPath('/collections/görevler')).toBe('görevler')
    expect(collectionIdFromPath('/collections')).toBeNull()
    expect(collectionIdFromPath('/collections/')).toBeNull()
    expect(collectionIdFromPath('/items/note')).toBeNull()
  })
})
