import type { TextRange } from '@/types/search'

export type MarkedPart = { text: string; isMarked: boolean }

// Ranges out of order, overlapping or past the end are cut to fit
export const markedParts = (
  text: string,
  ranges: readonly TextRange[],
): MarkedPart[] => {
  const parts: MarkedPart[] = []
  let at = 0

  for (const [rawStart, rawEnd] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const start = Math.max(at, Math.min(rawStart, text.length))
    const end = Math.min(rawEnd, text.length)
    if (end <= start) continue

    if (start > at) parts.push({ text: text.slice(at, start), isMarked: false })
    parts.push({ text: text.slice(start, end), isMarked: true })
    at = end
  }

  if (at < text.length) parts.push({ text: text.slice(at), isMarked: false })

  return parts
}
