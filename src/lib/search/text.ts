import type { TextRange } from '@/types/search'

// Letters and digits only: `$HOME` and `docker-compose` split into words
const WORD = /[\p{L}\p{N}\p{M}]+/gu
const NOT_WORD = /[^\p{L}\p{N}\p{M}]+/u

const SNIPPET_LENGTH = 120
const SNIPPET_LEAD = 40

export const splitWords = (text: string): string[] =>
  text.split(NOT_WORD).filter(Boolean)

// Drops accents and case: `sifre` finds `Şifre`, `istanbul` `İstanbul`
export const foldWord = (word: string): string =>
  word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i')

// Whole words whose folded form is one of `terms`
export const highlightsIn = (
  text: string,
  terms: ReadonlySet<string>,
): TextRange[] =>
  [...text.matchAll(WORD)]
    .filter((match) => terms.has(foldWord(match[0])))
    .map((match) => [match.index, match.index + match[0].length])

const cutAround = (line: string, at: number): string => {
  const start = Math.max(
    0,
    Math.min(at - SNIPPET_LEAD, line.length - SNIPPET_LENGTH),
  )
  const end = Math.min(line.length, start + SNIPPET_LENGTH)

  return `${start > 0 ? '…' : ''}${line.slice(start, end)}${end < line.length ? '…' : ''}`
}

// The first line with a matched word, cut to a short part around it
export const snippetFor = (
  text: string,
  terms: ReadonlySet<string>,
): { snippet: string; highlights: TextRange[] } | undefined => {
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+/g, ' ').trim()
    const [first] = highlightsIn(line, terms)

    if (first) {
      const snippet = cutAround(line, first[0])
      return { snippet, highlights: highlightsIn(snippet, terms) }
    }
  }

  return undefined
}
