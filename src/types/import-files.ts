import type { ItemTypeId } from '@/types/vault'

// Links have no file of their own, so a file never becomes one
export type ImportItemType = Exclude<ItemTypeId, 'url'>

// What a file becomes, before the user changes anything
export type FileGuess =
  | { status: 'refused'; reason: string }
  | {
      status: 'ready'
      type: ImportItemType
      // The types it may be changed to, the guess among them
      types: readonly ImportItemType[]
      title: string
      language: string
      // Null when it can't be saved as text
      text: string | null
    }

export type ImportRowStatus =
  'reading' | 'refused' | 'waiting' | 'saving' | 'failed'

export type ImportRow = {
  id: string
  name: string
  size: number | null
  // Null for a folder, which can't be read
  file: File | null
  status: ImportRowStatus
  // Why it was refused or failed
  reason: string | null
  type: ImportItemType
  types: readonly ImportItemType[]
  title: string
  language: string
  text: string | null
  // Null unless its file is being uploaded
  percent: number | null
}

export type ImportRowPatch = Partial<
  Pick<ImportRow, 'type' | 'title' | 'language'>
>

export type ImportOutcome =
  { success: true } | { success: false; error: string }

export type ImportRun = {
  saved: string[]
  failed: { id: string; error: string }[]
  // The ones not tried, because Stop was pressed
  left: string[]
}
