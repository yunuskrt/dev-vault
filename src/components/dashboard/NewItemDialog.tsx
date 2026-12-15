'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, FileUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useBlockFileDrop } from '@/hooks/useBlockFileDrop'
import { useFileImport } from '@/hooks/useFileImport'
import { useItemCreate } from '@/hooks/useItemCreate'
import { useLeaveWarning } from '@/hooks/useLeaveWarning'
import type { DroppedEntry } from '@/lib/dropped-file'
import { isUploadType } from '@/lib/item-form'
import type { ItemTypeId } from '@/types/vault'
import DiscardDialog from '@/components/dashboard/DiscardDialog'
import FileField from '@/components/dashboard/item-form/FileField'
import ItemForm from '@/components/dashboard/item-form/ItemForm'
import ImportFiles from '@/components/dashboard/new-item-dialog/ImportFiles'
import ImportFooter from '@/components/dashboard/new-item-dialog/ImportFooter'
import UploadProgress from '@/components/dashboard/new-item-dialog/UploadProgress'

type Props = {
  // Read once: the shell gives each opening a new key
  initialType: ItemTypeId
  initialCollectionIds: string[]
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

type Mode = 'item' | 'import'

const NewItemDialog = ({
  initialType,
  initialCollectionIds,
  open,
  onClose,
  returnFocus,
}: Props) => {
  const idPrefix = useId()
  const [mode, setMode] = useState<Mode>('item')
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const form = useItemCreate({
    idPrefix,
    initialType,
    initialCollectionIds,
    onDone: onClose,
  })
  const importer = useFileImport({ onDone: onClose })
  const { values, file, isSaving, percent } = form
  const isSending = percent !== null && percent < 100
  const isBusy = isSaving || importer.isRunning
  const hasImport = importer.rows.length > 0
  const hasSwitched = useRef(false)

  useLeaveWarning(open && (form.hasInput || hasImport))
  useBlockFileDrop(open)

  // The button that switched is gone, and the focus with it
  useEffect(() => {
    if (!hasSwitched.current) return

    hasSwitched.current = false
    const target = mode === 'import' ? 'import' : 'import-button'
    document.getElementById(`${idPrefix}-${target}`)?.focus()
  }, [mode, idPrefix])

  const switchTo = (next: Mode) => {
    hasSwitched.current = true
    setMode(next)
  }

  const importMany = (entries: DroppedEntry[]) => {
    importer.add(entries)
    switchTo('import')
  }

  const requestClose = () => {
    if (isBusy) return
    if (form.hasInput || hasImport) setIsDiscardOpen(true)
    else onClose()
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose()
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          showCloseButton={!isBusy}
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-160"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            form.focusField(isUploadType(values.type) ? 'file' : 'title')
          }}
          onCloseAutoFocus={(event) => {
            // Radix returns the focus only to a `DialogTrigger`
            event.preventDefault()
            returnFocus()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              if (mode === 'import') importer.start()
              else form.save()
            }
          }}
        >
          <DialogHeader className="shrink-0 flex-row items-center gap-2 border-b border-border p-4 pr-12">
            {mode === 'import' && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={importer.isRunning}
                aria-label="Back to new item"
                onClick={() => switchTo('item')}
              >
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            <DialogTitle className="flex-1">
              {mode === 'import' ? 'Import files' : 'New item'}
            </DialogTitle>
            {mode === 'item' && (
              <Button
                id={`${idPrefix}-import-button`}
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => switchTo('import')}
              >
                <FileUp aria-hidden="true" />
                Import files
              </Button>
            )}
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {mode === 'import' ? (
              <ImportFiles id={`${idPrefix}-import`} importer={importer} />
            ) : (
              <ItemForm
                idPrefix={idPrefix}
                values={values}
                errors={form.errors}
                canChangeType
                fileField={
                  isUploadType(values.type) && (
                    <FileField
                      id={`${idPrefix}-file`}
                      type={values.type}
                      file={file}
                      error={form.errors.file}
                      isDisabled={isSaving}
                      onChange={form.changeFile}
                      onError={form.refuseFile}
                      onManyFiles={importMany}
                    />
                  )
                }
                isDisabled={isSaving}
                onChange={form.change}
              />
            )}
          </div>

          {mode === 'item' && form.error && (
            <p
              role="alert"
              className="shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive"
            >
              {form.error}
            </p>
          )}

          {mode === 'item' && file && percent !== null && (
            <UploadProgress fileName={file.name} percent={percent} />
          )}

          <DialogFooter className="m-0 shrink-0">
            {mode === 'import' ? (
              <ImportFooter importer={importer} onCancel={requestClose} />
            ) : (
              <>
                {isSending ? (
                  <Button variant="outline" onClick={form.cancelUpload}>
                    Cancel upload
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled={isSaving}
                    onClick={requestClose}
                  >
                    Cancel
                  </Button>
                )}
                <Button disabled={isSaving} onClick={form.save}>
                  {isSaving && <Loader2 className="animate-spin" />}
                  {isSending ? 'Uploading…' : isSaving ? 'Saving…' : 'Save'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DiscardDialog
        title={hasImport ? 'Discard this import?' : 'Discard this item?'}
        open={isDiscardOpen}
        onOpenChange={setIsDiscardOpen}
        onDiscard={onClose}
      />
    </>
  )
}

export default NewItemDialog
