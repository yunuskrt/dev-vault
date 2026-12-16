import { describe, expect, it } from 'vitest'

import { toAbsolutePath } from '@/lib/filesystem/paths'
import { toAddress } from '@/lib/git/setup'

describe('toAddress', () => {
  it.each([
    'https://github.com/you/vault.git',
    'git@github.com:you/vault.git',
    'ssh://git@[::1]:22/vault.git',
    '/mnt/backup/vault.git',
    'C:\\vaults\\vault.git',
  ])('keeps %s', (address) => {
    expect(toAddress(`  ${address} `)).toBe(address)
  })

  it.each(['~/vault.git', './vault.git', '../vault.git'])(
    'makes %s a full path, as Git runs in another folder',
    (address) => {
      expect(toAddress(address)).toBe(toAbsolutePath(address))
    },
  )
})
