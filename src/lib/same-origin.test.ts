import { describe, expect, it } from 'vitest'

import { isSameOrigin } from '@/lib/same-origin'

const check = (headers: Record<string, string>): boolean =>
  isSameOrigin(
    new Request('http://localhost:3000/api', {
      headers: { host: 'localhost:3000', ...headers },
    }),
  )

describe('isSameOrigin', () => {
  it.each([
    ['a page of ours', { origin: 'http://localhost:3000' }],
    [
      'a page of ours in a new browser',
      { origin: 'http://localhost:3000', 'sec-fetch-site': 'same-origin' },
    ],
    ['a terminal', {}],
    [
      'a page behind a tunnel',
      { origin: 'https://my.tunnel', 'x-forwarded-host': 'my.tunnel' },
    ],
  ])('lets %s in', (_name, headers) => {
    expect(check(headers)).toBe(true)
  })

  it.each([
    ['another website', { origin: 'https://evil.example' }],
    ['another port', { origin: 'http://localhost:4000' }],
    ['a sandboxed page', { origin: 'null' }],
    ['another website that hides its name', { 'sec-fetch-site': 'cross-site' }],
    // Another program on this computer counts as the same site, not as us
    ['another local program', { 'sec-fetch-site': 'same-site' }],
  ])('keeps %s out', (_name, headers) => {
    expect(check(headers)).toBe(false)
  })
})
