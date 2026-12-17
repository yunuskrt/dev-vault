import { describe, expect, it } from 'vitest'

import {
  buildPaths,
  checkFileList,
  findLeaks,
  splitSecrets,
  withoutBuildPath,
} from '@scripts/package-checks'

const NEEDED = ['bin/devvault.js', 'dist/cli.js', '.next/BUILD_ID']

describe('checkFileList', () => {
  it('passes a package with what it needs and nothing else', () => {
    expect(
      checkFileList([...NEEDED, '.next/server/app/page.js', 'package.json']),
    ).toEqual({ missing: [], forbidden: [] })
  })

  it('names what is missing', () => {
    expect(checkFileList(['bin/devvault.js']).missing).toEqual([
      'dist/cli.js',
      '.next/BUILD_ID',
    ])
  })

  it.each([
    '.next/cache/images/a.webp',
    '.next/dev/server/app.js',
    '.next/node_modules/shiki-123/package.json',
    'src/cli/index.ts',
    'e2e/cli.spec.ts',
    'context/todo.md',
    'scripts/seed-vault.ts',
    '.env.local',
    '.next/standalone/.env',
  ])('refuses %s', (file) => {
    expect(checkFileList([...NEEDED, file]).forbidden).toEqual([file])
  })
})

describe('splitSecrets', () => {
  it('searches long values that the repository does not hold', () => {
    const tracked = [Buffer.from('const DEFAULT_FOLDER = "~/devvault"')]

    expect(
      splitSecrets(
        { OPENAI_API_KEY: 'sk-real-key-123', DEVVAULT_PATH: '~/devvault' },
        tracked,
      ),
    ).toEqual({ search: ['sk-real-key-123'], skipped: ['DEVVAULT_PATH'] })
  })

  it('leaves out short values, which would match anywhere', () => {
    expect(splitSecrets({ FLAG: 'true', N: '1234567' }, [])).toEqual({
      search: [],
      skipped: [],
    })
  })
})

describe('the path of the build', () => {
  const WINDOWS = 'C:\\Users\\ada\\dev-vault'

  it('is taken out of a manifest, on every system', () => {
    for (const root of ['/Users/ada/dev-vault', WINDOWS]) {
      const manifest = { appDir: root, turbopack: { root }, distDir: '.next' }

      const text = withoutBuildPath(JSON.stringify(manifest, null, 2), root)

      expect(JSON.parse(text)).toEqual({
        appDir: '.',
        turbopack: { root: '.' },
        distDir: '.next',
      })
    }
  })

  it.each([
    ['as it is', WINDOWS],
    ['in JSON', JSON.stringify({ root: WINDOWS })],
    ['with forward slashes', 'file:///C:/Users/ada/dev-vault/a.js'],
  ])('is found %s', (_how, text) => {
    const files = [{ name: 'a.js', bytes: Buffer.from(text) }]

    expect(findLeaks(files, buildPaths([WINDOWS]))).toEqual(['a.js'])
  })

  it('leaves out a short home folder, which would match anywhere', () => {
    expect(buildPaths(['/root', '/home/ada'])).toEqual(['/home/ada'])
  })
})

describe('findLeaks', () => {
  it('names the files that hold a secret, never the secret', () => {
    const files = [
      { name: 'dist/cli.js', bytes: Buffer.from('nothing here') },
      { name: '.next/server/a.js', bytes: Buffer.from('k="sk-real-key-123"') },
    ]

    const leaks = findLeaks(files, ['sk-real-key-123'])

    expect(leaks).toEqual(['.next/server/a.js'])
    expect(leaks.join()).not.toContain('sk-real-key-123')
  })

  it('finds nothing in a clean package', () => {
    expect(
      findLeaks([{ name: 'a.js', bytes: Buffer.from('x') }], ['secret-val']),
    ).toEqual([])
  })
})
