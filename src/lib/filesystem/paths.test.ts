import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  isSamePath,
  resolveInVault,
  toAbsolutePath,
  toShownPath,
  toVaultRelative,
  uniquePaths,
} from '@/lib/filesystem/paths'

const ROOT = path.resolve('/tmp/devvault-test-root')

describe('toAbsolutePath', () => {
  it.each([
    ['~', os.homedir()],
    ['~/vault', path.join(os.homedir(), 'vault')],
    ['~other/vault', path.resolve('~other/vault')],
    ['vault', path.resolve('vault')],
    [ROOT, ROOT],
  ])('reads %s as a shell would', (typed, expected) => {
    expect(toAbsolutePath(typed)).toBe(expected)
  })
})

describe('toShownPath', () => {
  it.each([
    [os.homedir(), '~'],
    [path.join(os.homedir(), 'devvault'), path.join('~', 'devvault')],
    // Only the home folder itself, not one whose name starts the same
    [`${os.homedir()}-other`, `${os.homedir()}-other`],
    [ROOT, ROOT],
  ])('shows %s as %s', (absolute, shown) => {
    expect(toShownPath(absolute)).toBe(shown)
  })
})

describe('resolveInVault', () => {
  it('resolves a vault-relative path inside the root', () => {
    expect(resolveInVault(ROOT, 'snippets/use-debounce-hook.md')).toBe(
      path.join(ROOT, 'snippets', 'use-debounce-hook.md'),
    )
  })

  it('allows the root itself', () => {
    expect(resolveInVault(ROOT, '')).toBe(ROOT)
  })

  it('refuses traversal above the root', () => {
    expect(() => resolveInVault(ROOT, '../../etc/passwd')).toThrow(VaultError)
  })

  it('refuses traversal hidden mid-path', () => {
    expect(() => resolveInVault(ROOT, 'snippets/../../secrets.md')).toThrow(
      VaultError,
    )
  })

  it('refuses an absolute path outside the root', () => {
    expect(() => resolveInVault(ROOT, '/etc/passwd')).toThrow(VaultError)
  })

  it('refuses a sibling directory sharing the root prefix', () => {
    // It starts with the same text as the root but is another folder
    expect(() =>
      resolveInVault(ROOT, '../devvault-test-root-other/x.md'),
    ).toThrow(VaultError)
  })

  it('reports the offending path without leaking the root', () => {
    try {
      resolveInVault(ROOT, '../../etc/passwd')
      expect.unreachable('should have thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(VaultError)
      expect((error as VaultError).code).toBe('PATH_ESCAPE')
      expect((error as VaultError).message).not.toContain(ROOT)
    }
  })
})

describe('toVaultRelative', () => {
  it('returns POSIX-separated vault-relative paths', () => {
    expect(toVaultRelative(ROOT, path.join(ROOT, 'notes', 'a.md'))).toBe(
      'notes/a.md',
    )
  })
})

describe('isSamePath', () => {
  it('ignores letter case on Windows, where folders do too', () => {
    expect(
      isSamePath('C:\\Users\\Me\\vault', 'c:\\users\\me\\vault', 'win32'),
    ).toBe(true)
    expect(isSamePath('C:\\one', 'C:\\two', 'win32')).toBe(false)
  })

  it('keeps letter case elsewhere', () => {
    expect(isSamePath('/home/me/Vault', '/home/me/vault', 'linux')).toBe(false)
    expect(isSamePath('/home/me/vault', '/home/me/vault', 'darwin')).toBe(true)
  })
})

describe('uniquePaths', () => {
  it('keeps the first spelling of each folder, in order', () => {
    const paths = ['C:\\B', 'C:\\a', 'c:\\b', 'C:\\A']
    expect(uniquePaths(paths, 'win32')).toEqual(['C:\\B', 'C:\\a'])
    expect(uniquePaths(paths, 'linux')).toEqual(paths)
    expect(uniquePaths(['/a', '/a'], 'linux')).toEqual(['/a'])
  })
})
