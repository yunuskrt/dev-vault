import { indentUnit } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { TAB_SIZES } from '@/lib/editor-settings'
import type { TabSize } from '@/types/editor-settings'

const TAB = '\t'

// Enough to tell, and it runs again after every key press
const MAX_LINES = 1_000

const spaces = (count: number): string => ' '.repeat(count)

// Where the language has a rule, it beats the setting
const LANGUAGE_INDENTS: ReadonlyMap<string, string> = new Map([
  ['python', spaces(4)],
  ['py', spaces(4)],
  ['go', TAB],
  ['makefile', TAB],
  ['make', TAB],
])

// Null when the text has no indentation to go by
export const findIndent = (lines: Iterable<string>): string | null => {
  const steps = new Map<TabSize, number>()
  let tabLines = 0
  let spaceLines = 0
  let previous: number | null = null
  let count = 0

  for (const line of lines) {
    if (++count > MAX_LINES) break
    if (!line.trim()) continue

    if (line.startsWith(TAB)) {
      tabLines += 1
      continue
    }

    const width = line.length - line.trimStart().length
    if (width > 1) spaceLines += 1

    // Only a step in: a step out can close several levels at once
    const step = previous === null ? 0 : width - previous
    const size = TAB_SIZES.find((candidate) => candidate === step)
    if (size) steps.set(size, (steps.get(size) ?? 0) + 1)
    previous = width
  }

  if (tabLines > spaceLines) return TAB

  const [best] = [...steps].sort(
    ([sizeA, countA], [sizeB, countB]) => countB - countA || sizeA - sizeB,
  )
  return best ? spaces(best[0]) : null
}

export const defaultIndent = (language: string, tabSize: TabSize): string =>
  LANGUAGE_INDENTS.get(language.trim().toLowerCase()) ?? spaces(tabSize)

// Follows the text, so pasted code keeps its own indentation
export const indentExtension = (
  language: string,
  tabSize: TabSize,
): Extension =>
  indentUnit.compute(
    ['doc'],
    ({ doc }) =>
      findIndent(doc.iterLines()) ?? defaultIndent(language, tabSize),
  )
