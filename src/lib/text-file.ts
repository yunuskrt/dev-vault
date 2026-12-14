import { contentTypeFor, extensionOf, isBinaryFile } from '@/lib/file-types'
import { MAX_HIGHLIGHT_LENGTH } from '@/lib/highlighter'
import { languageForFile, PLAIN_TEXT } from '@/lib/languages'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

// So what is shown is always coloured too
export const MAX_PREVIEW_BYTES = MAX_HIGHLIGHT_LENGTH

const hasTextName = (name: string): boolean =>
  extensionOf(name) === '.log' ||
  contentTypeFor(name).startsWith('text/') ||
  languageForFile(name) !== PLAIN_TEXT

// `maybe-text` has to be read to find out, as any ending can hold text
export const previewFor = (
  name: string,
  size: number,
): 'maybe-text' | 'too-long' | 'none' => {
  if (isBinaryFile(name)) return 'none'
  if (size <= MAX_PREVIEW_BYTES) return 'maybe-text'

  return hasTextName(name) ? 'too-long' : 'none'
}

// Null for bytes that aren't text
export const decodeText = (bytes: ArrayBuffer): string | null => {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return text.includes('\0') ? null : text
  } catch {
    return null
  }
}

export type TextFile =
  | { status: 'text'; text: string }
  | { status: 'binary' }
  | { status: 'failed'; error: string }

export const loadTextFile = async (
  url: string,
  signal?: AbortSignal,
): Promise<TextFile> => {
  try {
    const response = await fetch(url, { signal })
    if (!response.ok) {
      return { status: 'failed', error: 'This file could not be read.' }
    }

    const text = decodeText(await response.arrayBuffer())
    return text === null ? { status: 'binary' } : { status: 'text', text }
  } catch {
    return { status: 'failed', error: UNREACHABLE_MESSAGE }
  }
}
