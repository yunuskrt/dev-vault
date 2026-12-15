'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  holdsFiles,
  readDroppedEntries,
  readDroppedFile,
  type DroppedEntry,
} from '@/lib/dropped-file'
import { fieldMessageId } from '@/lib/field-aria'
import { IMAGE_ACCEPT, LARGE_UPLOAD_BYTES } from '@/lib/file-types'
import { formatFileSize } from '@/lib/format'
import { checkFile } from '@/lib/item-form'
import { cn } from '@/lib/utils'
import type { UploadItemType } from '@/types/item-form'
import ChosenFile from '@/components/dashboard/item-form/file-field/ChosenFile'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  id: string
  type: UploadItemType
  file: File | null
  error?: string
  isDisabled: boolean
  // Null takes the file away
  onChange: (file: File | null) => void
  onError: (message: string) => void
  // Several files go to the import list
  onManyFiles: (entries: DroppedEntry[]) => void
}

const LARGE_FILE_HINT = `Over ${formatFileSize(LARGE_UPLOAD_BYTES)}: it stays in the Git history for good, even after a delete.`

const FileField = ({
  id,
  type,
  file,
  error,
  isDisabled,
  onChange,
  onError,
  onManyFiles,
}: Props) => {
  const input = useRef<HTMLInputElement>(null)
  const [isHeldOver, setIsHeldOver] = useState(false)
  const hasLostFocus = useRef(false)

  const hint = file && file.size > LARGE_UPLOAD_BYTES ? LARGE_FILE_HINT : ''

  // The button that was pressed is gone, and the focus with it
  useEffect(() => {
    if (!hasLostFocus.current) return

    hasLostFocus.current = false
    document.getElementById(id)?.focus()
  }, [id, file])

  const change = (next: File | null) => {
    hasLostFocus.current = true
    onChange(next)
  }

  const drop = (event: React.DragEvent) => {
    setIsHeldOver(false)
    if (isDisabled || !holdsFiles(event.dataTransfer)) return

    event.preventDefault()
    const entries = readDroppedEntries(event.dataTransfer)
    if (entries.length > 1) {
      onManyFiles(entries)
      return
    }

    const dropped = readDroppedFile(event.dataTransfer)
    if (!dropped) return

    if ('error' in dropped) onError(dropped.error)
    else change(dropped.file)
  }

  const holdOver = (event: React.DragEvent) => {
    if (isDisabled || !holdsFiles(event.dataTransfer)) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsHeldOver(true)
  }

  // Not when another file was refused and this one is kept
  const isFileWrong = error && checkFile(type, file)
  const areaClass = cn(
    'rounded-lg border border-dashed border-input p-4 transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
    isHeldOver && 'border-primary bg-primary/10',
    isFileWrong && 'border-destructive',
  )
  const messageId = error || hint ? fieldMessageId(id) : undefined

  return (
    <FormField id={id} label="File" error={error} hint={hint || undefined}>
      <div
        role="group"
        aria-label={file ? `File: ${file.name}` : 'File'}
        aria-describedby={messageId}
        // Gets the focus once the button for choosing is gone
        {...(file ? { id, tabIndex: -1 } : {})}
        className={areaClass}
        onDragOver={holdOver}
        onDragLeave={(event) => {
          // Also sent when the pointer moves onto something inside
          const next = event.relatedTarget
          if (next instanceof Node && event.currentTarget.contains(next)) return
          setIsHeldOver(false)
        }}
        onDrop={drop}
      >
        {file ? (
          <ChosenFile file={file} onRemove={() => change(null)} />
        ) : (
          <div className="flex flex-col items-center gap-3 py-4">
            <Upload
              aria-hidden="true"
              className="size-6 text-muted-foreground"
            />
            <p className="text-sm text-muted-foreground">Drop a file here</p>
            <Button
              id={id}
              type="button"
              variant="outline"
              // The field's label would name it just "File"
              aria-label="Choose file"
              aria-describedby={messageId}
              onClick={() => input.current?.click()}
            >
              Choose file
            </Button>
          </div>
        )}
        <input
          ref={input}
          type="file"
          hidden
          accept={type === 'image' ? IMAGE_ACCEPT : undefined}
          onChange={(event) => {
            const chosen = event.target.files?.[0]
            // Or choosing the same file again would send no event
            event.target.value = ''
            if (chosen) change(chosen)
          }}
        />
      </div>
    </FormField>
  )
}

export default FileField
