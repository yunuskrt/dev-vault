import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  DRAFTS_DIR,
  ensureDir,
  fileInfo,
  fileModifiedAt,
  readTextFile,
  removeFile,
  writeTextFile,
} from '@/lib/filesystem/read-write'
import { isVaultManagedPath } from '@/lib/vault/layout'

const temporaryDirs: string[] = []

const makeRoot = async (): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-rw-'))
  temporaryDirs.push(dir)
  return dir
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('readTextFile', () => {
  it('normalises CRLF to LF', async () => {
    const root = await makeRoot()
    await fs.writeFile(
      path.join(root, 'a.md'),
      '---\r\nid: a\r\n---\r\n',
      'utf8',
    )

    expect(await readTextFile(root, 'a.md')).toBe('---\nid: a\n---\n')
  })

  it('leaves a lone CR alone', async () => {
    const root = await makeRoot()
    await fs.writeFile(path.join(root, 'a.md'), 'one\rtwo\n', 'utf8')

    expect(await readTextFile(root, 'a.md')).toBe('one\rtwo\n')
  })
})

describe('writeTextFile', () => {
  it('creates missing parent directories', async () => {
    const root = await makeRoot()
    await writeTextFile(root, 'snippets/react/use-previous.md', 'body\n')

    expect(await readTextFile(root, 'snippets/react/use-previous.md')).toBe(
      'body\n',
    )
  })

  it('writes LF even when handed CRLF', async () => {
    const root = await makeRoot()
    await writeTextFile(root, 'a.md', 'one\r\ntwo\r\n')

    const raw = await fs.readFile(path.join(root, 'a.md'), 'utf8')
    expect(raw).toBe('one\ntwo\n')
  })

  it('overwrites rather than appending', async () => {
    const root = await makeRoot()
    await writeTextFile(root, 'a.md', 'first\n')
    await writeTextFile(root, 'a.md', 'second\n')

    expect(await readTextFile(root, 'a.md')).toBe('second\n')
  })
})

describe('writeTextFile, when something goes wrong', () => {
  const failure = (code: string) => Object.assign(new Error(code), { code })
  const draftsIn = (root: string) => fs.readdir(path.join(root, DRAFTS_DIR))

  const makeNote = async (): Promise<string> => {
    const root = await makeRoot()
    await fs.writeFile(path.join(root, 'a.md'), 'old\n')
    return root
  }

  it('keeps the old text when the disk is full', async () => {
    const root = await makeNote()
    const write = fs.writeFile
    vi.spyOn(fs, 'writeFile').mockImplementationOnce(async (file) => {
      await write(file, 'ne')
      throw failure('ENOSPC')
    })

    await expect(writeTextFile(root, 'a.md', 'new\n')).rejects.toThrow('ENOSPC')
    expect(await readTextFile(root, 'a.md')).toBe('old\n')
    expect(await draftsIn(root)).toEqual([])
  })

  it('has the whole new text ready before the old one goes', async () => {
    const root = await makeNote()
    const rename = fs.rename
    const seen: string[] = []
    vi.spyOn(fs, 'rename').mockImplementationOnce(async (from, to) => {
      seen.push(await fs.readFile(to, 'utf8'), await fs.readFile(from, 'utf8'))
      await rename(from, to)
    })

    await writeTextFile(root, 'a.md', 'new\n')
    expect(seen).toEqual(['old\n', 'new\n'])
    expect(await readTextFile(root, 'a.md')).toBe('new\n')
    expect(await draftsIn(root)).toEqual([])
  })

  it('has the new text on the disk first, as the power can go', async () => {
    const root = await makeNote()
    const write = vi.spyOn(fs, 'writeFile')

    await writeTextFile(root, 'a.md', 'new\n')
    expect(write).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(path.join(root, DRAFTS_DIR)),
      'new\n',
      expect.objectContaining({ flush: true }),
    )
  })

  it.each(['EBUSY', 'EPERM', 'EACCES'])(
    'tries again while another program has the file open: %s',
    async (code) => {
      const root = await makeNote()
      const rename = vi
        .spyOn(fs, 'rename')
        .mockRejectedValueOnce(failure(code))
        .mockRejectedValueOnce(failure(code))

      await writeTextFile(root, 'a.md', 'new\n')
      expect(rename).toHaveBeenCalledTimes(3)
      expect(await readTextFile(root, 'a.md')).toBe('new\n')
    },
  )

  it('gives up on a file that stays open, and keeps the old text', async () => {
    const root = await makeNote()
    vi.spyOn(fs, 'rename').mockRejectedValue(failure('EBUSY'))

    await expect(writeTextFile(root, 'a.md', 'new\n')).rejects.toThrow('EBUSY')
    expect(await readTextFile(root, 'a.md')).toBe('old\n')
    expect(await draftsIn(root)).toEqual([])
  })

  it('does not replace a read-only file', async () => {
    const root = await makeNote()
    await fs.chmod(path.join(root, 'a.md'), 0o444)

    await expect(writeTextFile(root, 'a.md', 'new\n')).rejects.toThrow()
    expect(await readTextFile(root, 'a.md')).toBe('old\n')
  })

  it.skipIf(process.platform === 'win32')(
    'keeps who may read the file',
    async () => {
      const root = await makeNote()
      await fs.chmod(path.join(root, 'a.md'), 0o600)

      await writeTextFile(root, 'a.md', 'new\n')
      const { mode } = await fs.stat(path.join(root, 'a.md'))
      expect(mode & 0o777).toBe(0o600)
    },
  )

  it('keeps its drafts where Commit never takes them from', () => {
    expect(isVaultManagedPath(`${DRAFTS_DIR}/a.tmp`)).toBe(false)
  })
})

describe('ensureDir', () => {
  it('creates a nested directory and tolerates one that exists', async () => {
    const root = await makeRoot()
    await ensureDir(root, 'images/screenshots')
    await ensureDir(root, 'images/screenshots')

    const stats = await fs.stat(path.join(root, 'images/screenshots'))
    expect(stats.isDirectory()).toBe(true)
  })
})

describe('removeFile', () => {
  it('deletes a file and treats a missing one as done', async () => {
    const root = await makeRoot()
    await writeTextFile(root, 'a.md', 'x\n')

    await removeFile(root, 'a.md')
    await expect(fs.stat(path.join(root, 'a.md'))).rejects.toThrow()

    await expect(removeFile(root, 'a.md')).resolves.toBeUndefined()
  })
})

describe('fileModifiedAt', () => {
  it('returns the file mtime as an ISO string', async () => {
    const root = await makeRoot()
    await writeTextFile(root, 'a.md', 'x\n')

    const stats = await fs.stat(path.join(root, 'a.md'))
    expect(await fileModifiedAt(root, 'a.md')).toBe(stats.mtime.toISOString())
  })
})

describe('the traversal boundary', () => {
  it('refuses an escaping path on read, write and delete alike', async () => {
    const root = await makeRoot()

    await expect(readTextFile(root, '../../etc/passwd')).rejects.toThrow(
      VaultError,
    )
    await expect(writeTextFile(root, '../escaped.md', 'x')).rejects.toThrow(
      VaultError,
    )
    await expect(removeFile(root, '../escaped.md')).rejects.toThrow(VaultError)
    await expect(ensureDir(root, '../escaped')).rejects.toThrow(VaultError)
    await expect(fileModifiedAt(root, '../escaped.md')).rejects.toThrow(
      VaultError,
    )

    // Nothing was created beside the vault on the way to failing.
    await expect(
      fs.stat(path.join(path.dirname(root), 'escaped.md')),
    ).rejects.toThrow()
  })
})

describe('fileInfo', () => {
  it('has the number of bytes, not of characters', async () => {
    const root = await makeRoot()
    await fs.writeFile(path.join(root, 'a.txt'), 'Ölçü', 'utf8')
    await fs.writeFile(path.join(root, 'empty.txt'), '')

    expect((await fileInfo(root, 'a.txt'))?.size).toBe(7)
    expect((await fileInfo(root, 'empty.txt'))?.size).toBe(0)
  })

  it('has another version once the size or only the date changed', async () => {
    const root = await makeRoot()
    const file = path.join(root, 'a.txt')
    const versionAfter = async (content: string, date: string) => {
      await fs.writeFile(file, content)
      await fs.utimes(file, new Date(date), new Date(date))
      return (await fileInfo(root, 'a.txt'))?.version
    }

    const first = await versionAfter('red', '2026-01-01T00:00:00Z')
    expect(await versionAfter('red', '2026-01-01T00:00:00Z')).toBe(first)
    expect(await versionAfter('tan', '2026-01-02T00:00:00Z')).not.toBe(first)
    expect(await versionAfter('blue', '2026-01-01T00:00:00Z')).not.toBe(first)
  })

  it('is null for a file that is gone or outside the vault', async () => {
    const root = await makeRoot()
    const outside = await makeRoot()
    await fs.writeFile(path.join(outside, 'a.txt'), 'secret')

    expect(await fileInfo(root, 'gone.txt')).toBeNull()
    expect(
      await fileInfo(root, `../${path.basename(outside)}/a.txt`),
    ).toBeNull()
  })
})
