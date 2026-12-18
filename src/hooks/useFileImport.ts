'use client'

import { startTransition, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createItems } from '@/actions/vault'
import { callAction } from '@/lib/call-action'
import type { DroppedEntry } from '@/lib/dropped-file'
import { pluralize } from '@/lib/format'
import {
  importBatches,
  MAX_IMPORT_FILES,
  readImportFile,
  runImport,
} from '@/lib/import-files'
import { checkItemForm, emptyItemForm, isUploadType } from '@/lib/item-form'
import { PLAIN_TEXT } from '@/lib/languages'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { uploadFile } from '@/lib/upload-file'
import type { ItemFormCheck } from '@/types/item-form'
import type {
  FileGuess,
  ImportOutcome,
  ImportRow,
  ImportRowPatch,
} from '@/types/import-files'

type Options = {
  // Called when every file was saved
  onDone: () => void
}

export type FileImport = {
  rows: ImportRow[]
  // Files left out, over the limit of the list
  skipped: number
  isRunning: boolean
  // While running: the file being saved, counted from 1
  progress: { current: number; total: number } | null
  // After a run that left files in the list
  summary: string | null
  // Rows that Import would save
  readyCount: number
  add: (entries: DroppedEntry[]) => void
  change: (id: string, patch: ImportRowPatch) => void
  remove: (id: string) => void
  start: () => void
  retry: (id: string) => void
  stop: () => void
}

const CANCELLED_REASON = 'The upload was cancelled.'

const NOT_SAVED = 'This file could not be imported.'

// Saved as a file: an image, or anything that isn't text
const isUpload = (row: ImportRow): boolean =>
  isUploadType(row.type) && row.file !== null

const checkRow = (row: ImportRow): ItemFormCheck =>
  checkItemForm(
    {
      ...emptyItemForm(row.type),
      title: row.title,
      language: row.language,
      content: row.text ?? '',
    },
    row.file,
  )

const failureOf = (check: ItemFormCheck): ImportOutcome => ({
  success: false,
  error: check.success
    ? NOT_SAVED
    : (Object.values(check.errors).find(Boolean) ?? NOT_SAVED),
})

const readingRow = (id: string, entry: DroppedEntry): ImportRow => {
  const isFile = 'file' in entry

  return {
    id,
    name: isFile ? entry.file.name : entry.name,
    size: isFile ? entry.file.size : null,
    file: isFile ? entry.file : null,
    status: isFile ? 'reading' : 'refused',
    reason: isFile ? null : entry.error,
    type: 'file',
    types: ['file'],
    title: '',
    language: PLAIN_TEXT,
    text: null,
    percent: null,
  }
}

const guessedRow = (row: ImportRow, guess: FileGuess): ImportRow =>
  guess.status === 'refused'
    ? { ...row, status: 'refused', reason: guess.reason }
    : {
        ...row,
        status: 'waiting',
        type: guess.type,
        types: guess.types,
        title: guess.title,
        language: guess.language,
        text: guess.text,
      }

const isImportable = (row: ImportRow): boolean =>
  row.status === 'waiting' || row.status === 'failed'

export const useFileImport = ({ onDone }: Options): FileImport => {
  const router = useRouter()
  const [rows, setRows] = useState<ImportRow[]>([])
  const [skipped, setSkipped] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [progress, setProgress] = useState<FileImport['progress']>(null)
  const [summary, setSummary] = useState<string | null>(null)
  // The rows as they are now, for the import that runs over several renders
  const current = useRef<ImportRow[]>([])
  const nextId = useRef(0)
  const isStopped = useRef(false)
  const isBusy = useRef(false)

  const updateRows = (update: (rows: ImportRow[]) => ImportRow[]) => {
    current.current = update(current.current)
    setRows(current.current)
  }

  const updateRow = (id: string, update: (row: ImportRow) => ImportRow) =>
    updateRows((list) => list.map((row) => (row.id === id ? update(row) : row)))

  const add = (entries: DroppedEntry[]) => {
    const room = Math.max(0, MAX_IMPORT_FILES - current.current.length)
    const added = entries.slice(0, room).map((entry) => {
      nextId.current += 1
      return readingRow(`file-${nextId.current}`, entry)
    })

    setSkipped(entries.length - added.length)
    setSummary(null)
    updateRows((list) => [...list, ...added])

    for (const row of added) {
      if (!row.file) continue
      readImportFile(row.file).then((guess) =>
        updateRow(row.id, (latest) => guessedRow(latest, guess)),
      )
    }
  }

  // An edit after a failure clears it, so the row is tried again
  const change = (id: string, patch: ImportRowPatch) =>
    updateRow(id, (row) => ({
      ...row,
      ...patch,
      ...(row.status === 'failed' ? { status: 'waiting', reason: null } : {}),
    }))

  const remove = (id: string) => {
    setSkipped(0)
    updateRows((list) => list.filter((row) => row.id !== id))
  }

  const upload = async (row: ImportRow, file: File): Promise<ImportOutcome> => {
    const check = checkRow(row)
    if (!check.success || !isUploadType(row.type)) return failureOf(check)

    const sending = uploadFile(
      { ...check.data, type: row.type, file },
      (percent) => updateRow(row.id, (latest) => ({ ...latest, percent })),
    )
    return (await sending.result) ?? { success: false, error: CANCELLED_REASON }
  }

  // One action for the batch, so the vault is read once
  const createText = async (rows: ImportRow[]): Promise<ImportOutcome[]> => {
    const checks = rows.map(checkRow)
    const inputs = checks.flatMap((check) =>
      check.success ? [check.data] : [],
    )
    const result =
      inputs.length > 0 ? await callAction(() => createItems(inputs)) : null
    if (result && !result.success) {
      return rows.map(() => ({ success: false, error: result.error }))
    }

    let next = 0
    return checks.map((check) =>
      check.success
        ? (result?.data[next++] ?? { success: false, error: NOT_SAVED })
        : failureOf(check),
    )
  }

  const send = async (rows: ImportRow[]): Promise<ImportOutcome[]> => {
    const [first] = rows
    if (rows.length === 1 && first && isUpload(first) && first.file) {
      return [await upload(first, first.file)]
    }
    return createText(rows)
  }

  const save = async (ids: readonly string[]): Promise<ImportOutcome[]> => {
    const batch = ids.flatMap(
      (id) => current.current.find((row) => row.id === id) ?? [],
    )
    updateRows((list) =>
      list.map((row) =>
        ids.includes(row.id)
          ? {
              ...row,
              status: 'saving',
              reason: null,
              percent: isUpload(row) ? 0 : null,
            }
          : row,
      ),
    )

    let outcomes: ImportOutcome[]
    try {
      outcomes = await send(batch)
    } catch {
      outcomes = batch.map(() => ({
        success: false,
        error: UNREACHABLE_MESSAGE,
      }))
    }

    const byId = new Map(batch.map((row, index) => [row.id, outcomes[index]]))
    updateRows((list) =>
      list.flatMap((row) => {
        const outcome = byId.get(row.id)
        if (!outcome) return [row]
        if (outcome.success) return []
        return [
          { ...row, status: 'failed', reason: outcome.error, percent: null },
        ]
      }),
    )
    return ids.map((id) => byId.get(id) ?? { success: false, error: NOT_SAVED })
  }

  const finish = (saved: number, total: number, hasUploaded: boolean) => {
    const isEmpty = current.current.length === 0

    setSummary(isEmpty ? null : `Imported ${saved} of ${total}`)
    if (saved === 0) return

    toast.success(`Imported ${pluralize(saved, 'item')}`)
    // One transition, so the dialog leaves with the refreshed page
    startTransition(() => {
      // A Server Action refreshes by itself, an upload doesn't
      if (hasUploaded) router.refresh()
      if (isEmpty) onDone()
    })
  }

  const run = async (ids: string[]) => {
    if (isBusy.current || ids.length === 0) return

    isBusy.current = true
    isStopped.current = false
    setIsRunning(true)
    setSummary(null)

    const rowsToSave = current.current.filter((row) => ids.includes(row.id))
    const batches = importBatches(
      rowsToSave.map((row) => ({
        id: row.id,
        isUpload: isUpload(row),
        length: row.text?.length ?? 0,
      })),
    )
    const total = rowsToSave.length
    let started = 0

    const result = await runImport(
      batches,
      (batch) => {
        started += batch.length
        setProgress({ current: started, total })
        return save(batch)
      },
      () => isStopped.current,
    )

    isBusy.current = false
    setIsRunning(false)
    setProgress(null)
    const hasUploaded = rowsToSave.some(
      (row) => isUpload(row) && result.saved.includes(row.id),
    )
    finish(result.saved.length, total, hasUploaded)
  }

  return {
    rows,
    skipped,
    isRunning,
    progress,
    summary,
    readyCount: rows.filter(isImportable).length,
    add,
    change,
    remove,
    start: () => run(current.current.filter(isImportable).map((row) => row.id)),
    retry: (id) => run([id]),
    stop: () => {
      isStopped.current = true
    },
  }
}
