import { afterEach, describe, expect, it, vi } from 'vitest'

import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import {
  decodeText,
  loadTextFile,
  MAX_PREVIEW_BYTES,
  previewFor,
} from '@/lib/text-file'

const bytes = (...values: number[]): ArrayBuffer =>
  new Uint8Array(values).buffer

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('previewFor', () => {
  it('reads any file that could be text', () => {
    for (const name of ['a.txt', 'a.ts', 'LICENSE', 'a.xyz', 'a.svg']) {
      expect(previewFor(name, MAX_PREVIEW_BYTES)).toBe('maybe-text')
    }
  })

  it('does not read what is known to be something else', () => {
    expect(previewFor('a.pdf', 10)).toBe('none')
    expect(previewFor('a.png', 10)).toBe('none')
  })

  it('says too long only for what is text by its name', () => {
    const size = MAX_PREVIEW_BYTES + 1

    for (const name of ['server.log', 'a.txt', 'a.csv', 'a.json', 'a.py']) {
      expect(previewFor(name, size)).toBe('too-long')
    }
    expect(previewFor('a.docx', size)).toBe('none')
    expect(previewFor('a.pdf', size)).toBe('none')
  })
})

describe('decodeText', () => {
  it('reads UTF-8, with or without a byte order mark', () => {
    const text = new TextEncoder().encode('Ölçüm 😀')

    expect(decodeText(text.buffer)).toBe('Ölçüm 😀')
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0x61))).toBe('a')
    expect(decodeText(bytes())).toBe('')
  })

  it('is null for bytes that are not text', () => {
    expect(decodeText(bytes(0x61, 0xff, 0xfe))).toBeNull()
    expect(decodeText(bytes(0x61, 0x00, 0x62))).toBeNull()
  })
})

describe('loadTextFile', () => {
  const answerWith = (answer: () => Promise<Response>) =>
    vi.stubGlobal('fetch', vi.fn(answer))

  it('gives the text', async () => {
    answerWith(async () => new Response('hello'))

    expect(await loadTextFile('/a')).toEqual({ status: 'text', text: 'hello' })
  })

  it('asks for the given address and can be stopped', async () => {
    answerWith(async () => new Response('hello'))
    const { signal } = new AbortController()
    await loadTextFile('/api/assets/files/a.txt', signal)

    expect(fetch).toHaveBeenCalledWith('/api/assets/files/a.txt', { signal })
  })

  it('tells a file that is not text', async () => {
    answerWith(async () => new Response(bytes(0, 1, 2)))

    expect(await loadTextFile('/a')).toEqual({ status: 'binary' })
  })

  it('never shows an error answer as the content', async () => {
    answerWith(async () => Response.json({ error: 'x' }, { status: 404 }))

    expect(await loadTextFile('/a')).toEqual({
      status: 'failed',
      error: 'This file could not be read.',
    })
  })

  it('says when DevVault could not be reached', async () => {
    answerWith(() => Promise.reject(new TypeError('Failed to fetch')))

    expect(await loadTextFile('/a')).toEqual({
      status: 'failed',
      error: UNREACHABLE_MESSAGE,
    })
  })
})
