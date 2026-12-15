import { describe, expect, it } from 'vitest'

import { FILE_TOO_LARGE_MESSAGE, MAX_UPLOAD_BYTES } from '@/lib/file-types'
import {
  firstHeading,
  guessImport,
  importBatches,
  nameWithoutEnding,
  normalizeLineEndings,
  readImportFile,
  runImport,
  UNREADABLE_REASON,
} from '@/lib/import-files'
import { ITEM_LIMITS } from '@/lib/item-limits'
import { LANGUAGES } from '@/lib/languages'
import type { FileGuess, ImportOutcome } from '@/types/import-files'

const TEXT_TYPES = ['snippet', 'command', 'prompt', 'note', 'file']

const guess = (name: string, text: string | null, size = 10): FileGuess =>
  guessImport({ name, size }, text)

const ready = (result: FileGuess) => {
  if (result.status !== 'ready') throw new Error(`refused: ${result.reason}`)
  return result
}

describe('guessImport', () => {
  it('makes Markdown and text files notes, titled by their first heading', () => {
    expect(ready(guess('setup.md', 'Intro\n\n# Docker setup\n'))).toMatchObject(
      { type: 'note', title: 'Docker setup', types: TEXT_TYPES },
    )
    expect(ready(guess('todo.txt', '# Today ##\n')).title).toBe('Today')
    expect(ready(guess('a.markdown', 'no heading')).type).toBe('note')
  })

  it('titles a note without a heading by its name, without the ending', () => {
    expect(ready(guess('Çalışma notları.md', 'text')).title).toBe(
      'Çalışma notları',
    )
    expect(ready(guess('README.txt', '## Only a level two')).title).toBe(
      'README',
    )
  })

  it('makes code a snippet in its language, titled by its name', () => {
    expect(ready(guess('useDebounce.ts', 'export {}'))).toMatchObject({
      type: 'snippet',
      language: 'typescript',
      title: 'useDebounce.ts',
      text: 'export {}',
    })
    expect(ready(guess('main.py', 'x = 1')).language).toBe('python')
    expect(ready(guess('Dockerfile', 'FROM node')).language).toBe('docker')
    expect(ready(guess('package.json', '{}')).language).toBe('json')
  })

  it('only guesses languages from our list', () => {
    const values = LANGUAGES.map((language) => language.value)
    for (const name of [
      'a.ts',
      'a.sh',
      'a.yml',
      'a.hpp',
      'Dockerfile',
      'a.x',
    ]) {
      expect(values).toContain(ready(guess(name, 'x')).language)
    }
  })

  it('makes images images, which may only become files', () => {
    expect(ready(guess('photo.png', null))).toMatchObject({
      type: 'image',
      types: ['image', 'file'],
      text: null,
    })
    expect(ready(guess('logo.svg', '<svg/>')).type).toBe('image')
  })

  it('makes anything that is not text a file, and only a file', () => {
    expect(ready(guess('report.pdf', null))).toMatchObject({
      type: 'file',
      types: ['file'],
      title: 'report.pdf',
    })
    expect(ready(guess('legacy.ts', null)).types).toEqual(['file'])
  })

  it('makes other text a file that may become any text type', () => {
    expect(ready(guess('LICENSE', 'MIT'))).toMatchObject({
      type: 'file',
      types: TEXT_TYPES,
      text: 'MIT',
    })
  })

  it('makes text over the limit for content a file', () => {
    const long = 'a'.repeat(ITEM_LIMITS.content + 1)
    expect(ready(guess('big.md', long))).toMatchObject({
      type: 'file',
      types: ['file'],
      text: null,
    })
    expect(ready(guess('ok.md', 'a'.repeat(ITEM_LIMITS.content))).type).toBe(
      'note',
    )
  })

  it('refuses an empty file and one over the upload limit', () => {
    expect(guess('empty.md', '', 0)).toEqual({
      status: 'refused',
      reason: 'That file is empty.',
    })
    expect(guess('huge.zip', null, MAX_UPLOAD_BYTES + 1)).toEqual({
      status: 'refused',
      reason: FILE_TOO_LARGE_MESSAGE,
    })
  })

  it('cuts a long title to the limit', () => {
    const name = `${'a'.repeat(300)}.ts`
    expect(ready(guess(name, 'x')).title).toHaveLength(ITEM_LIMITS.title)
  })
})

describe('firstHeading', () => {
  it('skips a heading in a code block or in frontmatter', () => {
    const text = [
      '---',
      '# a YAML comment',
      'title: x',
      '---',
      '```bash',
      '# a shell comment',
      '```',
      '# The real one',
    ].join('\n')

    expect(firstHeading(text)).toBe('The real one')
  })

  it('needs a space after the #', () => {
    expect(firstHeading('#hashtag\n#  Spaced  ')).toBe('Spaced')
    expect(firstHeading('plain')).toBeNull()
  })
})

describe('nameWithoutEnding', () => {
  it('drops the last ending only', () => {
    expect(nameWithoutEnding('notes.backup.md')).toBe('notes.backup')
    expect(nameWithoutEnding('.env')).toBe('.env')
    expect(nameWithoutEnding('Makefile')).toBe('Makefile')
  })
})

describe('normalizeLineEndings', () => {
  it('turns CRLF into LF and leaves the rest', () => {
    expect(normalizeLineEndings('a\r\nb\nc\r\n')).toBe('a\nb\nc\n')
  })
})

class UnreadableFile extends File {
  override arrayBuffer(): Promise<ArrayBuffer> {
    return Promise.reject(new Error('gone'))
  }
}

describe('readImportFile', () => {
  it('reads text with LF line endings', async () => {
    const file = new File(['# Title\r\nline\r\n'], 'a.md')
    expect(ready(await readImportFile(file)).text).toBe('# Title\nline\n')
  })

  it('makes text in an old encoding a file', async () => {
    // "ç" in ISO-8859-9, which isn't valid UTF-8
    const file = new File([new Uint8Array([0x61, 0xe7, 0x0a])], 'old.txt')
    expect(ready(await readImportFile(file))).toMatchObject({
      type: 'file',
      types: ['file'],
    })
  })

  it('does not read a file whose ending says it is binary', async () => {
    const file = new File(['%PDF looks like text'], 'doc.pdf')
    expect(ready(await readImportFile(file)).text).toBeNull()
  })

  it('refuses a file that can no longer be read', async () => {
    const file = new UnreadableFile(['x'], 'moved.ts')
    expect(await readImportFile(file)).toEqual({
      status: 'refused',
      reason: UNREADABLE_REASON,
    })
  })
})

describe('importBatches', () => {
  const row = (id: string, isUpload = false, length = 1) => ({
    id,
    isUpload,
    length,
  })

  it('keeps the order, with each upload alone between batches of text', () => {
    const rows = [row('a'), row('b'), row('img', true), row('c'), row('d')]
    expect(importBatches(rows)).toEqual([['a', 'b'], ['img'], ['c', 'd']])
  })

  it('splits text into batches of the given size', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => row(id))
    expect(importBatches(rows, 2)).toEqual([['a', 'b'], ['c', 'd'], ['e']])
    expect(importBatches([])).toEqual([])
  })

  it('starts a new batch before its text passes the limit', () => {
    const rows = [row('a', false, 6), row('b', false, 4), row('c', false, 1)]
    expect(importBatches(rows, 10, 10)).toEqual([['a', 'b'], ['c']])
    expect(importBatches([row('big', false, 30), row('d')], 10, 10)).toEqual([
      ['big'],
      ['d'],
    ])
  })
})

describe('runImport', () => {
  const ok = (ids: readonly string[]): ImportOutcome[] =>
    ids.map(() => ({ success: true }))

  it('saves one batch at a time, in order', async () => {
    const calls: string[][] = []
    let release: () => void = () => undefined

    const run = runImport(
      [['a', 'b'], ['c']],
      async (ids) => {
        calls.push([...ids])
        if (ids[0] === 'a') {
          await new Promise<void>((done) => {
            release = done
          })
        }
        return ok(ids)
      },
      () => false,
    )

    await new Promise((done) => setTimeout(done, 0))
    expect(calls).toEqual([['a', 'b']])

    release()
    expect(await run).toEqual({ saved: ['a', 'b', 'c'], failed: [], left: [] })
    expect(calls).toEqual([['a', 'b'], ['c']])
  })

  it('goes on after a failure and reports it', async () => {
    const result = await runImport(
      [['a', 'b'], ['c']],
      async (ids) =>
        ids.map((id) =>
          id === 'b'
            ? { success: false, error: 'Ignored by Git' }
            : { success: true },
        ),
      () => false,
    )

    expect(result).toEqual({
      saved: ['a', 'c'],
      failed: [{ id: 'b', error: 'Ignored by Git' }],
      left: [],
    })
  })

  it('finishes the current batch on Stop and leaves the rest', async () => {
    let isStopped = false
    const result = await runImport(
      [['a'], ['b', 'c'], ['d']],
      async (ids) => {
        isStopped = true
        return ok(ids)
      },
      () => isStopped,
    )

    expect(result).toEqual({ saved: ['a'], failed: [], left: ['b', 'c', 'd'] })
  })

  it('counts a file the answer left out as failed', async () => {
    const result = await runImport(
      [['a', 'b']],
      async () => [],
      () => false,
    )
    expect(result.failed.map(({ id }) => id)).toEqual(['a', 'b'])
  })
})
