import { describe, expect, it } from 'vitest'

import { createAppLogFilter } from '@/cli/app-log'

const shown = (lines: string[]): string[] => lines.filter(createAppLogFilter())

const UNSET_BLOCK = [
  "⨯ d [VaultError]: DevVault doesn't know where your vault is yet.",
  '    at /app/.next/server/chunks/ssr/a.js:56:1213',
  '    at async /app/.next/server/chunks/ssr/b.js:1:4202 {',
  "  code: 'VAULT_PATH_UNSET',",
  "  digest: '174930690'",
  '}',
]

describe('createAppLogFilter', () => {
  it('hides the unset-vault error that the setup screen answers', () => {
    expect(shown([...UNSET_BLOCK, ...UNSET_BLOCK])).toEqual([])
  })

  it('hides the plain form of it too', () => {
    expect(
      shown(["⨯ VaultError: DevVault doesn't know where your vault is yet."]),
    ).toEqual([])
  })

  it('shows the line after the hidden error', () => {
    expect(shown([...UNSET_BLOCK, 'Error: something else'])).toEqual([
      'Error: something else',
    ])
  })

  it('shows every other error with its stack', () => {
    const other = [
      "⨯ d [VaultError]: The vault's config file is not valid.",
      '    at /app/.next/server/chunks/ssr/a.js:1:1 {',
      "  code: 'CONFIG_INVALID',",
      '}',
    ]

    expect(shown(other)).toEqual(other)
  })
})
