import { describe, expect, it } from 'vitest'

import {
  holdsFiles,
  readDroppedEntries,
  readDroppedFile,
} from '@/lib/dropped-file'
import { FOLDER_REASON } from '@/lib/import-files'

type Entry = { file: File; isDirectory?: boolean }

const dropOf = (entries: Entry[], types = ['Files']): DataTransfer =>
  ({
    types,
    files: entries.map((entry) => entry.file),
    items: entries.map(({ file, isDirectory = false }) => ({
      kind: 'file',
      webkitGetAsEntry: () => ({ isDirectory, name: file.name }),
      getAsFile: () => file,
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

describe('readDroppedEntries', () => {
  it('gives every file, and a folder by its name with the reason', () => {
    const other = new File(['y'], 'b.ts')
    const folder = { file: new File([], 'docs'), isDirectory: true }

    expect(
      readDroppedEntries(dropOf([{ file: FILE }, folder, { file: other }])),
    ).toEqual([
      { file: FILE },
      { name: 'docs', error: FOLDER_REASON },
      { file: other },
    ])
  })

  it('leaves out dropped text', () => {
    const text = {
      types: ['text/plain'],
      files: [],
      items: [{ kind: 'string', webkitGetAsEntry: () => null }],
    } as unknown as DataTransfer

    expect(readDroppedEntries(text)).toEqual([])
  })
})

describe('holdsFiles', () => {
  it('tells files from text', () => {
    expect(holdsFiles(dropOf([]))).toBe(true)
    expect(holdsFiles(dropOf([], ['text/plain']))).toBe(false)
    expect(holdsFiles(null)).toBe(false)
  })
})
