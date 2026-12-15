import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { GET } from '@/app/api/assets/[...path]/route'

// Checks the headers, and that every failure gives the same answer

const temporaryDirs: string[] = []

const makeVault = async (): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-assetroute-'))
  temporaryDirs.push(root)

  await fs.mkdir(path.join(root, 'images'), { recursive: true })
  await fs.mkdir(path.join(root, 'notes'), { recursive: true })
  await fs.mkdir(path.join(root, '.devvault'), { recursive: true })
  await fs.writeFile(path.join(root, 'images/diagram.png'), 'PNG-BYTES')
  await fs.writeFile(path.join(root, 'notes/secret.md'), 'private note')
  await fs.writeFile(path.join(root, '.devvault/config.json'), '{}')

  process.env.DEVVAULT_PATH = root
  return root
}

const get = (
  segments: string[],
  headers: Record<string, string> = {},
): Promise<Response> =>
  GET(new Request('http://localhost/api/assets', { headers }), {
    params: Promise.resolve({ path: segments }),
  })

const originalVaultPath = process.env.DEVVAULT_PATH

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalVaultPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('GET /api/assets/[...path]', () => {
  it('serves a vault binary with the headers a browser needs', async () => {
    // Vault files aren't in `public/`, so images load only through this
    await makeVault()

    const response = await get(['images', 'diagram.png'])

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('content-length')).toBe('9')
    expect(await response.text()).toBe('PNG-BYTES')
  })

  it('sends headers that stop an uploaded file executing', async () => {
    // An uploaded SVG or HTML file could run scripts without these
    await makeVault()

    const response = await get(['images', 'diagram.png'])

    expect(response.headers.get('content-security-policy')).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    )
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    // Kept, but never used again without asking
    expect(response.headers.get('cache-control')).toBe('no-cache')
  })

  it('sends nothing again while the file is the same', async () => {
    await makeVault()
    const first = await get(['images', 'diagram.png'])
    const etag = first.headers.get('etag') ?? ''

    expect(etag).toMatch(/^".+"$/)
    for (const tag of [etag, `W/${etag}`, `"other", ${etag}`]) {
      const again = await get(['images', 'diagram.png'], {
        'if-none-match': tag,
      })

      expect(again.status).toBe(304)
      expect(await again.text()).toBe('')
      for (const name of [
        'etag',
        'cache-control',
        'content-security-policy',
        'x-content-type-options',
      ]) {
        expect(again.headers.get(name)).toBe(first.headers.get(name))
      }
    }
  })

  it('sends a file again once its size or only its date changed', async () => {
    const root = await makeVault()
    const file = path.join(root, 'images/diagram.png')
    const tagNow = async () =>
      (await get(['images', 'diagram.png'])).headers.get('etag') ?? ''

    const first = await tagNow()
    await fs.utimes(file, new Date(), new Date('2026-01-01T00:00:00Z'))
    const second = await tagNow()
    await fs.writeFile(file, 'NEW-BYTES-LONGER')
    await fs.utimes(file, new Date(), new Date('2026-01-01T00:00:00Z'))

    for (const tag of [first, second]) {
      const response = await get(['images', 'diagram.png'], {
        'if-none-match': tag,
      })
      expect(response.status).toBe(200)
      expect(await response.text()).toBe('NEW-BYTES-LONGER')
    }
    expect(second).not.toBe(first)
  })

  it('answers 404 for a file that is gone, whatever tag is sent', async () => {
    const root = await makeVault()
    const etag = (await get(['images', 'diagram.png'])).headers.get('etag')
    await fs.rm(path.join(root, 'images/diagram.png'))

    const response = await get(['images', 'diagram.png'], {
      'if-none-match': etag ?? '',
    })
    expect(response.status).toBe(404)
  })

  it('falls back to a type the browser will download, not render', async () => {
    const root = await makeVault()
    await fs.writeFile(path.join(root, 'images/thing.weird'), 'x')

    const response = await get(['images', 'thing.weird'])

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/octet-stream',
    )
  })

  it('answers every failure identically, so it cannot be used to probe', async () => {
    // A difference between these would tell an attacker what exists
    await makeVault()

    const cases: string[][] = [
      ['..', '..', 'etc', 'passwd'],
      ['images', '..', '..', '..', 'etc', 'passwd'],
      ['notes', 'secret.md'],
      ['.devvault', 'config.json'],
      ['images', 'does-not-exist.png'],
      ['images'],
      [],
    ]

    const responses = await Promise.all(
      cases.map(async (segments) => {
        const response = await get(segments)
        return { status: response.status, body: await response.text() }
      }),
    )

    for (const response of responses) {
      expect(response.status).toBe(404)
      expect(response.body).toBe('{"error":"That file is not available."}')
    }

    // One distinct answer between them, not several.
    expect(new Set(responses.map((r) => r.body)).size).toBe(1)
  })

  // Windows makes links only in Developer Mode
  it.skipIf(process.platform === 'win32')(
    'does not serve a file a symlink points at outside the vault',
    async () => {
      // The path looks fine until the link is followed
      const root = await makeVault()
      const outside = await fs.mkdtemp(
        path.join(os.tmpdir(), 'devvault-outside-'),
      )
      temporaryDirs.push(outside)
      await fs.writeFile(path.join(outside, 'secret.txt'), 'SECRET')
      await fs.symlink(
        path.join(outside, 'secret.txt'),
        path.join(root, 'images/escape.txt'),
      )

      const response = await get(['images', 'escape.txt'])

      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain('SECRET')
    },
  )

  it('404s rather than throwing when the vault is not configured', async () => {
    await makeVault()
    delete process.env.DEVVAULT_PATH

    const response = await get(['images', 'diagram.png'])

    expect(response.status).toBe(404)
    // The setup error names an environment variable; the endpoint must not.
    expect(await response.text()).not.toContain('DEVVAULT_PATH')
  })
})
