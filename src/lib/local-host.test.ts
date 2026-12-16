import { describe, expect, it } from 'vitest'

import { isLocalHost, isLocalRequest } from '@/lib/local-host'

describe('isLocalHost', () => {
  it.each([
    'localhost',
    'localhost:3000',
    'LOCALHOST:3000',
    '127.0.0.1',
    '127.0.0.1:3100',
    '[::1]',
    '[::1]:3000',
  ])('lets %s in', (host) => {
    expect(isLocalHost(host)).toBe(true)
  })

  it.each([
    ['a rebound domain', 'evil.example:3000'],
    ['a name that starts like ours', 'localhost.evil.example'],
    ['a name that ends like ours', 'evil-localhost:3000'],
    ['another loopback address', '127.0.0.2:3000'],
    ['this computer on the network', '192.168.1.20:3000'],
    ['a port that is not a number', 'localhost:abc'],
    ['nothing at all', ''],
    ['no header', null],
  ])('keeps out %s', (_name, host) => {
    expect(isLocalHost(host)).toBe(false)
  })
})

describe('isLocalRequest', () => {
  const check = (headers: Record<string, string>) =>
    isLocalRequest(new Headers(headers))

  it('lets in a request to this computer', () => {
    expect(check({ host: 'localhost:3000' })).toBe(true)
  })

  it('lets in a local forwarded host', () => {
    expect(
      check({ host: 'localhost:3000', 'x-forwarded-host': 'localhost:3000' }),
    ).toBe(true)
  })

  it('keeps out a rebound domain that claims to be forwarded from us', () => {
    // A page may set X-Forwarded-Host; it can't change Host
    expect(
      check({ host: 'evil.example:3000', 'x-forwarded-host': 'localhost' }),
    ).toBe(false)
  })

  it('keeps out a forwarded host that is not ours', () => {
    expect(
      check({ host: 'localhost:3000', 'x-forwarded-host': 'my.tunnel' }),
    ).toBe(false)
  })
})
