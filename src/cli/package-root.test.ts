import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { findPackageRoot, isSourceCheckout } from '@/cli/package-root'

let base: string

const at = (...parts: string[]): string => path.join(base, ...parts)

const makePackage = async (folder: string, name: string): Promise<void> => {
  await fs.mkdir(folder, { recursive: true })
  await fs.writeFile(
    path.join(folder, 'package.json'),
    JSON.stringify({ name }),
  )
}

beforeEach(async () => {
  base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-root-')),
  )
  await makePackage(at('app'), 'dev-vault')
})

afterEach(async () => {
  await fs.rm(base, { recursive: true, force: true })
})

describe('findPackageRoot', () => {
  it('finds it from src/cli in a checkout', async () => {
    await fs.mkdir(at('app', 'src', 'cli'), { recursive: true })

    expect(await findPackageRoot(at('app', 'src', 'cli'), 'dev-vault')).toBe(
      at('app'),
    )
  })

  it('finds it from dist in an installed copy', async () => {
    await fs.mkdir(at('app', 'dist'), { recursive: true })

    expect(await findPackageRoot(at('app', 'dist'), 'dev-vault')).toBe(
      at('app'),
    )
  })

  it('passes over a package.json with another name', async () => {
    await makePackage(at('app', 'dist'), 'something-else')

    expect(await findPackageRoot(at('app', 'dist'), 'dev-vault')).toBe(
      at('app'),
    )
  })

  it('fails when no folder above has it', async () => {
    await expect(findPackageRoot(at('app'), 'not-here')).rejects.toThrow(
      'No package.json named not-here',
    )
  })
})

describe('isSourceCheckout', () => {
  it('is true with the app source next to package.json', async () => {
    await fs.mkdir(at('app', 'src', 'app'), { recursive: true })

    expect(await isSourceCheckout(at('app'))).toBe(true)
  })

  it('is false for an installed copy', async () => {
    await fs.mkdir(at('app', 'dist'), { recursive: true })

    expect(await isSourceCheckout(at('app'))).toBe(false)
  })
})
