import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetGitCaches } from '@/lib/git/simple-git-service'
import { readVault } from '@/lib/vault/reader'
import { POST } from '@/app/api/items/upload/route'

const temporaryDirs: string[] = []

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

const makeVault = async (options: { repo?: boolean } = {}): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-upload-'))
  temporaryDirs.push(root)

  if (options.repo !== false) {
    git(root, 'init', '-b', 'main')
    git(root, 'config', 'user.name', 'Vault Tester')
    git(root, 'config', 'user.email', 'tester@example.com')
  }

  process.env.DEVVAULT_PATH = root
  return root
}

type UploadFields = Record<string, string>

const upload = (
  file: { name: string; body: string; type?: string } | null,
  fields: UploadFields = {},
  headers: Record<string, string> = {},
): Promise<Response> => {
  const form = new FormData()
  if (file) {
    form.set(
      'file',
      new File([file.body], file.name, { type: file.type ?? 'image/png' }),
    )
  }
  for (const [key, value] of Object.entries(fields)) form.set(key, value)

  return POST(
    new Request('http://localhost/api/items/upload', {
      method: 'POST',
      body: form,
      headers: { host: 'localhost', ...headers },
    }),
  )
}

const originalVaultPath = process.env.DEVVAULT_PATH

beforeEach(() => {
  resetGitCaches()
})

afterEach(async () => {
  process.env.DEVVAULT_PATH = originalVaultPath
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('POST /api/items/upload', () => {
  it('writes the asset and a sidecar the reader loads as one item', async () => {
    const root = await makeVault()

    const response = await upload(
      { name: 'diagram.png', body: 'PNG-BYTES' },
      { title: 'Architecture diagram', tags: 'design,verify' },
    )
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(payload.data.path).toBe('images/diagram.png')

    // Both files are there, side by side
    expect(
      await fs.readFile(path.join(root, 'images/diagram.png'), 'utf8'),
    ).toBe('PNG-BYTES')

    const vault = await readVault(root)
    expect(vault.errors).toEqual([])
    expect(vault.items).toHaveLength(1)
    expect(vault.items[0]).toMatchObject({
      type: 'image',
      title: 'Architecture diagram',
      fileName: 'diagram.png',
      tags: ['design', 'verify'],
    })
    expect(vault.itemPaths.get(vault.items[0].id)).toBe('images/diagram.png.md')
  })

  it('stages both files, not just the sidecar', async () => {
    // Or the item would be committed without its file
    const root = await makeVault()

    await upload({ name: 'diagram.png', body: 'PNG' })

    expect(
      git(root, 'status', '--porcelain', '-u').trim().split('\n').sort(),
    ).toEqual(['A  images/diagram.png', 'A  images/diagram.png.md'])
  })

  it('infers the type from the browser’s content type', async () => {
    const root = await makeVault()

    await upload({ name: 'notes.txt', body: 'text', type: 'text/plain' })

    const vault = await readVault(root)
    expect(vault.items[0]).toMatchObject({ type: 'file' })
    expect(vault.itemPaths.get(vault.items[0].id)).toBe('files/notes.txt.md')
  })

  it('honours an explicit type over the inferred one', async () => {
    const root = await makeVault()

    await upload({ name: 'diagram.png', body: 'PNG' }, { type: 'file' })

    const vault = await readVault(root)
    expect(vault.items[0]).toMatchObject({ type: 'file' })
  })

  it('falls back to the filename as the title', async () => {
    // The only title available when the caller sends nothing but a file.
    const root = await makeVault()

    await upload({ name: 'diagram.png', body: 'PNG' })

    expect((await readVault(root)).items[0].title).toBe('diagram.png')
  })

  it('sanitises a hostile filename instead of trusting it', async () => {
    const root = await makeVault()

    const response = await upload({
      name: '../../../../etc/passwd.png',
      body: 'PNG',
    })
    const payload = await response.json()

    expect(payload.success).toBe(true)
    expect(payload.data.path).toBe('images/passwd.png')

    // Nothing was written outside the vault, and nothing escaped `images/`.
    expect(await fs.readdir(path.join(root, 'images'))).toEqual(
      expect.arrayContaining(['passwd.png', 'passwd.png.md']),
    )
    expect(
      await fs
        .readdir(path.dirname(root))
        .then((entries) => entries.includes('etc')),
    ).toBe(false)
  })

  it('suffixes a colliding filename rather than overwriting', async () => {
    // Overwriting would silently destroy the asset an existing item points at.
    const root = await makeVault()

    await upload({ name: 'diagram.png', body: 'FIRST' })
    const second = await upload({ name: 'diagram.png', body: 'SECOND' })

    expect((await second.json()).data.path).toBe('images/diagram-2.png')
    expect(
      await fs.readFile(path.join(root, 'images/diagram.png'), 'utf8'),
    ).toBe('FIRST')
    expect(
      await fs.readFile(path.join(root, 'images/diagram-2.png'), 'utf8'),
    ).toBe('SECOND')

    const vault = await readVault(root)
    expect(vault.items).toHaveLength(2)
    expect(vault.errors).toEqual([])
  })

  it('writes nothing when the upload was cancelled at the end', async () => {
    const root = await makeVault()
    const form = new FormData()
    form.set('file', new File(['x'], 'a.png'))
    const cancel = new AbortController()
    const request = new Request('http://localhost/api/items/upload', {
      method: 'POST',
      headers: { host: 'localhost' },
      signal: cancel.signal,
    })
    // Every byte is here, and then the connection goes
    request.formData = async () => {
      cancel.abort()
      return form
    }

    expect((await (await POST(request)).json()).success).toBe(false)
    expect(git(root, 'status', '--porcelain', '-uall')).toBe('')
    expect((await readVault(root)).items).toEqual([])
  })

  it('rejects a request with no file', async () => {
    await makeVault()

    const response = await upload(null, { title: 'Nothing attached' })

    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe('No file was uploaded.')
  })

  it('rejects a request that is not multipart at all', async () => {
    await makeVault()

    const response = await POST(
      new Request('http://localhost/api/items/upload', {
        method: 'POST',
        body: 'not a form',
        headers: { host: 'localhost', 'Content-Type': 'text/plain' },
      }),
    )

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('multipart')
  })

  it('rejects a file over the size limit before writing it', async () => {
    const root = await makeVault()

    const response = await upload({
      name: 'huge.png',
      body: 'x'.repeat(26 * 1024 * 1024),
    })

    expect(response.status).toBe(413)
    expect((await response.json()).error).toContain('25MB')
    // Nothing on disk, and no half-created item.
    expect(await fs.readdir(root).then((e) => e.includes('images'))).toBe(false)
    expect((await readVault(root)).items).toEqual([])
  })

  it('removes the asset and half a sidecar when the disk is full', async () => {
    const root = await makeVault()
    const writeFile = fs.writeFile
    const spy = vi
      .spyOn(fs, 'writeFile')
      .mockImplementation(async (file, ...rest) => {
        if (!String(file).endsWith('.md')) return writeFile(file, ...rest)
        await writeFile(file, 'half')
        throw new Error('disk full')
      })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await upload({ name: 'diagram.png', body: 'PNG' })
    spy.mockRestore()
    log.mockRestore()

    expect(response.status).toBe(500)
    expect((await response.json()).success).toBe(false)
    expect(await fs.readdir(path.join(root, 'images'))).toEqual([])
  })

  it('keeps a sidecar that another program wrote at that moment', async () => {
    const root = await makeVault()
    const writeFile = fs.writeFile
    const spy = vi
      .spyOn(fs, 'writeFile')
      .mockImplementation(async (file, ...rest) => {
        await writeFile(file, ...rest)
        if (String(file).endsWith('.png')) {
          await writeFile(`${String(file)}.md`, 'THEIRS')
        }
      })

    const response = await upload({ name: 'diagram.png', body: 'PNG' })
    spy.mockRestore()

    expect(response.status).toBe(400)
    expect(await fs.readdir(path.join(root, 'images'))).toEqual([
      'diagram.png.md',
    ])
    expect(
      await fs.readFile(path.join(root, 'images/diagram.png.md'), 'utf8'),
    ).toBe('THEIRS')
  })

  it('keeps both files when another program holds the Git lock', async () => {
    const root = await makeVault()
    const lock = path.join(root, '.git', 'index.lock')
    await fs.writeFile(lock, '', 'utf8')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await upload({ name: 'diagram.png', body: 'PNG' })

    expect(response.status).toBe(200)
    expect((await fs.readdir(path.join(root, 'images'))).sort()).toEqual([
      'diagram.png',
      'diagram.png.md',
    ])
    expect(log).toHaveBeenCalledTimes(2)
    log.mockRestore()
  })

  it('leaves nothing behind when the vault config is broken', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, '.devvault'))
    await fs.writeFile(path.join(root, '.devvault/config.json'), '{ broken')

    const response = await upload({ name: 'diagram.png', body: 'PNG' })

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('is not valid JSON')
    expect(await fs.readdir(root)).not.toContain('images')
  })

  it('works in a vault that is not a Git repository', async () => {
    const root = await makeVault({ repo: false })

    const response = await upload({ name: 'diagram.png', body: 'PNG' })

    expect((await response.json()).success).toBe(true)
    expect((await readVault(root)).items).toHaveLength(1)
  })

  it('leaks no path when the vault is misconfigured', async () => {
    await makeVault()
    process.env.DEVVAULT_PATH = '/no/such/vault/anywhere'

    const response = await upload({ name: 'diagram.png', body: 'PNG' })
    const payload = await response.json()

    expect(payload.success).toBe(false)
    expect(payload.error).not.toContain('/no/such/vault')
    expect(payload.error).not.toMatch(/\n\s*at /)
  })

  it('refuses a page drawn for another vault, and writes nothing', async () => {
    // A vault opened from the terminal since the page was drawn
    const root = await makeVault()
    const { readOpenVault } = await import('@/lib/vault/vault-list')
    const { key } = await readOpenVault()

    const stale = await upload(
      { name: 'diagram.png', body: 'PNG' },
      { vaultKey: 'a'.repeat(16) },
    )
    const current = await upload(
      { name: 'other.png', body: 'PNG' },
      { vaultKey: key },
    )

    expect(stale.status).toBe(409)
    expect((await stale.json()).error).toMatch(/Another vault was opened/)
    expect(current.status).toBe(200)
    expect(await fs.readdir(path.join(root, 'images'))).toEqual([
      'other.png',
      'other.png.md',
    ])
  })

  it('refuses a request from another website and writes nothing', async () => {
    const root = await makeVault()

    const response = await upload(
      { name: 'a.png', body: 'PNG' },
      {},
      { host: 'localhost:3000', origin: 'https://evil.example' },
    )

    expect(response.status).toBe(403)
    expect((await response.json()).error).toBe(
      "This upload didn't come from DevVault.",
    )
    expect(await fs.readdir(root)).not.toContain('images')
  })

  it('refuses a page whose domain was rebound to this computer', async () => {
    // Its origin matches its host, so only the host gives it away
    const root = await makeVault()

    const response = await upload(
      { name: 'a.png', body: 'PNG' },
      {},
      { host: 'evil.example:3000', origin: 'http://evil.example:3000' },
    )

    expect(response.status).toBe(403)
    expect(await fs.readdir(root)).not.toContain('images')
  })

  it.each(['*.log', '*.log.md'])(
    'refuses a file that the rule %s hides, before writing it',
    async (rule) => {
      const root = await makeVault()
      await fs.writeFile(path.join(root, '.gitignore'), `${rule}\n`)

      const response = await upload({
        name: 'Server.log',
        body: 'log',
        type: 'text/plain',
      })
      const { error } = await response.json()

      expect(response.status).toBe(400)
      expect(error).toContain('Git ignores `files/server.log')
      expect(error).toContain('never be committed')
      expect((await readVault(root)).items).toEqual([])
      expect(
        await fs.readdir(path.join(root, 'files')).catch(() => []),
      ).toEqual([])
    },
  )

  // Windows makes links only in Developer Mode
  it.skipIf(process.platform === 'win32')(
    'goes on when Git cannot say what it ignores',
    async () => {
      const root = await makeVault()
      // Git refuses to look behind a link
      await fs.mkdir(path.join(root, 'pictures'))
      await fs.symlink('pictures', path.join(root, 'images'))
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})

      const response = await upload({ name: 'a.png', body: 'PNG' })
      const logged = log.mock.calls.flat().join('\n')
      log.mockRestore()

      expect(response.status).toBe(200)
      expect(logged).toContain('could not check the ignore rules')
      expect(await fs.readdir(path.join(root, 'pictures'))).toContain('a.png')
    },
  )

  it('keeps every one of six files uploaded at once under one name', async () => {
    const root = await makeVault()
    const bodies = ['0', '1', '2', '3', '4', '5']

    const responses = await Promise.all(
      bodies.map((body) =>
        upload({ name: 'race.txt', body, type: 'text/plain' }),
      ),
    )
    const paths = await Promise.all(
      responses.map(async (response) => (await response.json()).data.path),
    )

    const saved = await Promise.all(
      paths.map((file) => fs.readFile(path.join(root, file), 'utf8')),
    )
    expect(saved).toEqual(bodies)

    // One id each too, or the reader would hide five of them
    const { items, errors } = await readVault(root)
    expect(errors).toEqual([])
    expect(items).toHaveLength(6)
  })

  it('takes the next name when another program was faster', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'images'))
    await fs.writeFile(path.join(root, 'images/a.png'), 'THEIRS')
    // As if their file came right after DevVault looked at the folder
    const spy = vi.spyOn(fs, 'readdir').mockResolvedValueOnce([])

    const response = await upload({ name: 'a.png', body: 'OURS' })
    spy.mockRestore()

    expect((await response.json()).data.path).toBe('images/a-2.png')
    expect(await fs.readFile(path.join(root, 'images/a.png'), 'utf8')).toBe(
      'THEIRS',
    )
  })

  it('never writes over a file that only looks like a `.md` of ours', async () => {
    const root = await makeVault()

    // Added by hand: an upload would be renamed to `a-txt.md`
    await fs.mkdir(path.join(root, 'files'))
    await fs.writeFile(path.join(root, 'files/a.txt.md'), 'NOTES')

    const response = await upload({
      name: 'a.txt',
      body: 'A',
      type: 'text/plain',
    })

    expect((await response.json()).data.path).toBe('files/a-2.txt')
    expect(await fs.readFile(path.join(root, 'files/a.txt.md'), 'utf8')).toBe(
      'NOTES',
    )
  })

  it('counts a name as taken whatever its capitals are', async () => {
    const root = await makeVault()
    await fs.mkdir(path.join(root, 'files'))
    await fs.writeFile(path.join(root, 'files/A.txt.md'), 'NOTES')

    const response = await upload({
      name: 'a.txt',
      body: 'A',
      type: 'text/plain',
    })

    expect((await response.json()).data.path).toBe('files/a-2.txt')
    expect(await fs.readFile(path.join(root, 'files/A.txt.md'), 'utf8')).toBe(
      'NOTES',
    )
  })

  it('loads an uploaded Markdown file as a file, whatever is in it', async () => {
    const root = await makeVault()
    const body = '---\nid: other\ntitle: Other\ntype: file\n---\n# Hello'

    await upload({ name: 'readme.md', body, type: 'text/markdown' })

    const { items, errors, assetPaths } = await readVault(root)
    expect(errors).toEqual([])
    expect(items.map(({ title }) => title)).toEqual(['readme.md'])
    expect(assetPaths.get(items[0].id)).toBe('files/readme.md')
  })

  it.each([
    [{ title: 'x'.repeat(201) }, 'The title can be at most 200 characters.'],
    [
      { description: 'x'.repeat(2_001) },
      'The description can be at most 2,000 characters.',
    ],
    [{ tags: 'x'.repeat(51) }, 'A tag can be at most 50 characters.'],
    [
      { tags: Array.from({ length: 51 }, (_, i) => `t${i}`).join(',') },
      'Use at most 50 tags.',
    ],
  ])('refuses what the form refuses, case %#', async (fields, message) => {
    const root = await makeVault()

    const response = await upload({ name: 'a.png', body: 'PNG' }, fields)

    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe(message)
    expect(await fs.readdir(root)).not.toContain('images')
  })

  it('cleans the tags as the form does', async () => {
    const root = await makeVault()

    await upload({ name: 'a.png', body: 'PNG' }, { tags: '#React, react, , b' })

    expect((await readVault(root)).items[0].tags).toEqual(['React', 'b'])
  })

  it('saves every collection sent, a comma in an id included', async () => {
    const root = await makeVault()
    const form = new FormData()
    form.set('file', new File(['PNG'], 'a.png', { type: 'image/png' }))
    for (const id of ['notes', 'a,b', ' ', 'q&a'])
      form.append('collectionIds', id)

    const response = await POST(
      new Request('http://localhost/api/items/upload', {
        method: 'POST',
        body: form,
        headers: { host: 'localhost' },
      }),
    )

    expect(response.status).toBe(200)
    expect((await readVault(root)).items[0].collectionIds).toEqual([
      'notes',
      'a,b',
      'q&a',
    ])
  })

  it('cuts a title that comes from a long file name', async () => {
    const root = await makeVault()

    // The emoji is two units long, and the limit falls in its middle
    await upload({ name: `${'x'.repeat(199)}😀.png`, body: 'PNG' })

    expect((await readVault(root)).items[0].title).toBe('x'.repeat(199))
  })
})
