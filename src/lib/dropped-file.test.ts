import { describe, expect, it } from 'vitest'

import { holdsFiles, readDroppedFile } from '@/lib/dropped-file'

type Entry = { file: File; isDirectory?: boolean }

const dropOf = (entries: Entry[], types = ['Files']): DataTransfer =>
  ({
    types,
    files: entries.map((entry) => entry.file),
    items: entries.map(({ isDirectory = false }) => ({
      kind: 'file',
      webkitGetAsEntry: () => ({ isDirectory }),
    })),
  }) as unknown as DataTransfer

const FILE = new File(['x'], 'a.txt')

describe('readDroppedFile', () => {
  it('gives the one file', () => {
    expect(readDroppedFile(dropOf([{ file: FILE }]))).toEqual({ file: FILE })
  })

  it('refuses a folder, also one among files', () => {
    const folder = { file: new File([], 'docs'), isDirectory: true }
    const error = "Folders can't be uploaded."

    expect(readDroppedFile(dropOf([folder]))).toEqual({ error })
    expect(readDroppedFile(dropOf([{ file: FILE }, folder]))).toEqual({ error })
  })

  it('refuses several files', () => {
    expect(readDroppedFile(dropOf([{ file: FILE }, { file: FILE }]))).toEqual({
      error: 'Choose one file.',
    })
  })

  it('is null for dropped text', () => {
    const text = {
      types: ['text/plain'],
      files: [],
      items: [{ kind: 'string', webkitGetAsEntry: () => null }],
    } as unknown as DataTransfer

    expect(readDroppedFile(text)).toBeNull()
  })
})

describe('holdsFiles', () => {
  it('tells files from text', () => {
    expect(holdsFiles(dropOf([]))).toBe(true)
    expect(holdsFiles(dropOf([], ['text/plain']))).toBe(false)
    expect(holdsFiles(null)).toBe(false)
  })
})
