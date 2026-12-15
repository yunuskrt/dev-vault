'use client'

import React, { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FileImport } from '@/hooks/useFileImport'
import { holdsFiles, readDroppedEntries } from '@/lib/dropped-file'
import { MAX_IMPORT_FILES } from '@/lib/import-files'
import { cn } from '@/lib/utils'
import ImportRow from '@/components/dashboard/new-item-dialog/import-files/ImportRow'

type Props = {
  // The button for choosing files has this id
  id: string
  importer: FileImport
}

const ImportFiles = ({ id, importer }: Props) => {
  const input = useRef<HTMLInputElement>(null)
  const [isHeldOver, setIsHeldOver] = useState(false)
  const { rows, skipped, isRunning, progress, summary } = importer

  const holdOver = (event: React.DragEvent) => {
    if (isRunning || !holdsFiles(event.dataTransfer)) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsHeldOver(true)
  }

  // The removed button had the focus, so a neighbour takes it
  const removeRow = (index: number) => {
    const neighbour = rows[index + 1] ?? rows[index - 1]
    const target = neighbour ? `${id}-${neighbour.id}-remove` : id
    document.getElementById(target)?.focus()
    const row = rows[index]
    if (row) importer.remove(row.id)
  }

  const drop = (event: React.DragEvent) => {
    setIsHeldOver(false)
    if (isRunning || !holdsFiles(event.dataTransfer)) return

    event.preventDefault()
    importer.add(readDroppedEntries(event.dataTransfer))
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className={cn(
          'flex flex-col items-center gap-3 rounded-lg border border-dashed border-input p-4 text-center transition-colors',
          isHeldOver && 'border-primary bg-primary/10',
        )}
        onDragOver={holdOver}
        onDragLeave={(event) => {
          // Also sent when the pointer moves onto something inside
          const next = event.relatedTarget
          if (next instanceof Node && event.currentTarget.contains(next)) return
          setIsHeldOver(false)
        }}
        onDrop={drop}
      >
        <Upload aria-hidden="true" className="size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Drop files here, up to {MAX_IMPORT_FILES} at once
        </p>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={isRunning}
          onClick={() => input.current?.click()}
        >
          Choose files
        </Button>
        {rows.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Markdown and text files become notes, code a snippet, images an
            image, and anything else a file. You can change each before saving.
          </p>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])]
            // Or choosing the same files again would send no event
            event.target.value = ''
            importer.add(chosen.map((file) => ({ file })))
          }}
        />
      </div>

      {skipped > 0 && (
        <p className="text-sm text-muted-foreground">
          Only the first {MAX_IMPORT_FILES} files are in the list. {skipped}{' '}
          more were left out.
        </p>
      )}

      {rows.length > 0 && (
        <ul aria-label="Files to import" className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <ImportRow
              key={row.id}
              row={row}
              idPrefix={`${id}-${row.id}`}
              isDisabled={isRunning}
              onChange={(patch) => importer.change(row.id, patch)}
              onRemove={() => removeRow(index)}
              onRetry={() => importer.retry(row.id)}
            />
          ))}
        </ul>
      )}

      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {progress
          ? `Importing ${progress.current} of ${progress.total}`
          : (summary ?? '')}
      </p>
    </div>
  )
}

export default ImportFiles
