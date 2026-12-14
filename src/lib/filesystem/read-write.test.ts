import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { VaultError } from '@/lib/errors'
import {
  ensureDir,
  fileInfo,
  fileModifiedAt,
  readTextFile,
  removeFile,
  writeTextFile,
} from '@/lib/filesystem/read-write'

const temporaryDirs: string[] = []

const makeRoot = async (): Promise<string> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-rw-'))
  temporaryDirs.push(dir)
  return dir
}

afterEach(async () => {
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
