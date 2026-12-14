import { describe, expect, it } from 'vitest'

import { isWebUrl } from '@/lib/safe-url'

describe('isWebUrl', () => {
  it.each([
    'https://example.com',
    'http://localhost:3000/a?b#c',
    'HTTPS://EXAMPLE.COM',
  ])('allows %s', (url) => {
    expect(isWebUrl(url)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    // The browser drops the line break, so this would run too
    'java\nscript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'mailto:a@b.c',
    '//example.com',
    './other.md',
    'example.com',
    '',
  ])('refuses %j', (url) => {
    expect(isWebUrl(url)).toBe(false)
  })
})
