import { NextRequest } from 'next/server'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { describe, expect, it } from 'vitest'

import { config, proxy } from '@/proxy'

type Init = { method?: string; body?: string; headers?: Record<string, string> }

const request = (path: string, host: string, init: Init = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    ...init,
    headers: { host, ...init.headers },
  })

const isPassedOn = (response: Response): boolean =>
  response.headers.get('x-middleware-next') === '1'

describe('proxy', () => {
  it('passes on a request to this computer', () => {
    expect(isPassedOn(proxy(request('/', 'localhost:3000')))).toBe(true)
    expect(isPassedOn(proxy(request('/', '127.0.0.1:3000')))).toBe(true)
  })

  it.each([
    ['a page', '/', {}],
    ['an AI route', '/api/ai/tags', { method: 'POST', body: '{}' }],
    // A Server Action is a POST to a page, with its id in a header
    [
      'a Server Action',
      '/settings',
      { method: 'POST', body: '[]', headers: { 'next-action': 'abc' } },
    ],
  ])('refuses %s on a rebound domain', (_name, path, init) => {
    const response = proxy(request(path, 'evil.example:3000', init))

    expect(response.status).toBe(403)
    expect(isPassedOn(response)).toBe(false)
  })
})

describe('proxy paths', () => {
  const runsOn = (url: string) => unstable_doesMiddlewareMatch({ config, url })

  it.each([
    '/',
    '/items/snippet',
    '/settings',
    '/api/ai/tags',
    '/api/search',
    '/api/assets/images/a.png',
    '/api/items/upload/more',
  ])('runs on %s', (url) => {
    expect(runsOn(url)).toBe(true)
  })

  it('skips the upload, which checks its own host', () => {
    // A proxy would cut an upload's body off at 10 MB
    expect(runsOn('/api/items/upload')).toBe(false)
  })
})
