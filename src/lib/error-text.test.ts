import { describe, expect, it } from 'vitest'

import { pageErrorMessage } from '@/lib/error-text'

describe('pageErrorMessage', () => {
  it('names the terminal for an error from the server', () => {
    const error = Object.assign(new Error('x'), { digest: '3501190412' })

    expect(pageErrorMessage(error)).toMatch(/terminal where DevVault runs/)
  })

  it.each([
    ['an error', new Error('x')],
    [
      'an error with an empty id',
      Object.assign(new Error('x'), { digest: '' }),
    ],
    ['a string', 'x'],
    ['null', null],
    ['nothing', undefined],
  ])("names the browser's console for %s from the browser", (_name, error) => {
    expect(pageErrorMessage(error)).toMatch(/browser's console/)
  })

  it('never shows the text of the error, which can hold a path', () => {
    const secret = '/Users/someone/vault'
    const fromServer = Object.assign(new Error(secret), { digest: '1' })

    expect(pageErrorMessage(fromServer)).not.toContain(secret)
    expect(pageErrorMessage(new Error(secret))).not.toContain(secret)
    expect(pageErrorMessage(secret)).not.toContain(secret)
  })
})
