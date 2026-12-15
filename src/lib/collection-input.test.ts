import { describe, expect, it } from 'vitest'

import {
  checkCollectionForm,
  emptyCollectionForm,
  firstCollectionError,
} from '@/lib/collection-input'

describe('checkCollectionForm', () => {
  it('trims the name and the description', () => {
    expect(
      checkCollectionForm({ name: '  DevOps ', description: ' Servers\n' }),
    ).toEqual({
      success: true,
      data: { name: 'DevOps', description: 'Servers' },
    })
  })

  it('asks for a name, and keeps an empty description', () => {
    expect(
      checkCollectionForm({ ...emptyCollectionForm(), name: '   ' }),
    ).toEqual({ success: false, errors: { name: 'A name is required.' } })
    expect(checkCollectionForm({ name: 'A', description: '' })).toEqual({
      success: true,
      data: { name: 'A', description: '' },
    })
  })

  it('refuses a name or a description over its limit', () => {
    const check = checkCollectionForm({
      name: 'x'.repeat(201),
      description: 'y'.repeat(2_001),
    })

    expect(check).toEqual({
      success: false,
      errors: {
        name: 'The name can be at most 200 characters.',
        description: 'The description can be at most 2,000 characters.',
      },
    })
  })
})

describe('firstCollectionError', () => {
  it('follows the order of the form', () => {
    expect(firstCollectionError({ description: 'x', name: 'y' })).toBe('name')
    expect(firstCollectionError({ description: 'x' })).toBe('description')
    expect(firstCollectionError({})).toBeUndefined()
  })
})
