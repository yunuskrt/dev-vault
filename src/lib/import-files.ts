import { extensionOf, isBinaryFile, isImageFile } from '@/lib/file-types'
import { checkFileSize, titleFromFileName } from '@/lib/item-form'
import { ITEM_LIMITS } from '@/lib/item-limits'
import { languageForFile, PLAIN_TEXT } from '@/lib/languages'
import { decodeText } from '@/lib/text-file'
import type {
  FileGuess,
  ImportItemType,
  ImportOutcome,
  ImportRun,
} from '@/types/import-files'

// No vault imports: the dialog in the browser uses this file

export const MAX_IMPORT_FILES = 50

export const FOLDER_REASON = "Folders can't be imported."

export const UNREADABLE_REASON = 'That file could not be read.'

const TEXT_TYPES: readonly ImportItemType[] = [
  'snippet',
  'command',
  'prompt',
  'note',
  'file',
]

const IMAGE_TYPES: readonly ImportItemType[] = ['image', 'file']

const FILE_TYPES: readonly ImportItemType[] = ['file']

const NOTE_ENDINGS = new Set(['.md', '.markdown', '.txt'])

// A UTF-16 unit is at most 3 bytes, so more is surely over the limit
const MAX_TEXT_BYTES = ITEM_LIMITS.content * 3

// Saved with LF, like every file DevVault writes
export const normalizeLineEndings = (text: string): string =>
  text.replace(/\r\n/g, '\n')

export const nameWithoutEnding = (name: string): string => {
  const extension = extensionOf(name)
  return extension ? name.slice(0, -extension.length) : name
}

const FRONTMATTER = /^---\n[\s\S]*?\n---(?:\n|$)/

const HEADING = /^#[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/

const FENCE = /^(?:```|~~~)/

// A `#` line in a code block or in YAML is no heading
export const firstHeading = (text: string): string | null => {
  let isInFence = false

  for (const line of text.replace(FRONTMATTER, '').split('\n')) {
    if (FENCE.test(line.trimStart())) isInFence = !isInFence
    else if (!isInFence) {
      const heading = HEADING.exec(line)?.[1].trim()
      if (heading) return heading
    }
  }

  return null
}

const ready = (
  type: ImportItemType,
  types: readonly ImportItemType[],
  title: string,
  language: string,
  text: string | null,
): FileGuess => ({ status: 'ready', type, types, title, language, text })

// Why: context/features/phase-21d-import-files.md § Contract
export const guessImport = (
  file: Pick<File, 'name' | 'size'>,
  text: string | null,
): FileGuess => {
  const refusal = checkFileSize(file)
  if (refusal) return { status: 'refused', reason: refusal }

  const { name } = file
  const fileTitle = titleFromFileName(name)
  const language = languageForFile(name)

  if (isImageFile(name)) {
    return ready('image', IMAGE_TYPES, fileTitle, language, null)
  }
  if (text === null || text.length > ITEM_LIMITS.content) {
    return ready('file', FILE_TYPES, fileTitle, language, null)
  }

  if (NOTE_ENDINGS.has(extensionOf(name))) {
    const title = titleFromFileName(
      firstHeading(text) ?? nameWithoutEnding(name),
    )
    return ready('note', TEXT_TYPES, title, language, text)
  }

  const type = language === PLAIN_TEXT ? 'file' : 'snippet'
  return ready(type, TEXT_TYPES, fileTitle, language, text)
}

const readText = async (file: File): Promise<string | null> => {
  const { name, size } = file
  if (isImageFile(name) || isBinaryFile(name) || size > MAX_TEXT_BYTES)
    return null

  const text = decodeText(await file.arrayBuffer())
  return text === null ? null : normalizeLineEndings(text)
}

// Only the browser reads the file. Nothing but its name leaves this page
export const readImportFile = async (file: File): Promise<FileGuess> => {
  if (checkFileSize(file)) return guessImport(file, null)

  try {
    return guessImport(file, await readText(file))
  } catch {
    return { status: 'refused', reason: UNREADABLE_REASON }
  }
}

// Measured: context/features/phase-21d-import-files.md § Notes
export const IMPORT_BATCH_SIZE = 10

// The action's body limit holds one item at its longest, so a batch too
export const MAX_BATCH_LENGTH = ITEM_LIMITS.content

type BatchRow = { id: string; isUpload: boolean; length: number }

// In the order of the list. An upload goes alone, through its own route
export const importBatches = (
  rows: readonly BatchRow[],
  size: number = IMPORT_BATCH_SIZE,
  maxLength: number = MAX_BATCH_LENGTH,
): string[][] => {
  const batches: string[][] = []
  let text: string[] = []
  let length = 0

  const close = () => {
    if (text.length > 0) batches.push(text)
    text = []
    length = 0
  }

  for (const row of rows) {
    if (row.isUpload) {
      close()
      batches.push([row.id])
      continue
    }

    if (length + row.length > maxLength) close()
    text.push(row.id)
    length += row.length
    if (text.length === size) close()
  }

  close()
  return batches
}

// One batch after another: two files of one title must get two names
export const runImport = async (
  batches: readonly (readonly string[])[],
  save: (ids: readonly string[]) => Promise<ImportOutcome[]>,
  isStopped: () => boolean,
): Promise<ImportRun> => {
  const run: ImportRun = { saved: [], failed: [], left: [] }

  for (const [index, ids] of batches.entries()) {
    if (isStopped()) {
      run.left = batches.slice(index).flat()
      break
    }

    const outcomes = await save(ids)
    ids.forEach((id, position) => {
      const outcome = outcomes[position]
      if (outcome?.success) run.saved.push(id)
      else run.failed.push({ id, error: outcome?.error ?? 'Not saved.' })
    })
  }

  return run
}
